const crypto = require('node:crypto')
const https = require('node:https')

const hmac = (key, text) => crypto.createHmac('sha256', key).update(text).digest('hex')
function paymentError(code, message) {
  const error = new Error(message)
  error.code = code
  error.exposed = true
  return error
}
function paymentConfig(appid, env = process.env) {
  return {
    appid,
    enabled: env.XQ_VPAY_ENABLED === 'true' && env.XQ_AD_MODE === 'managed',
    iosEnabled: env.XQ_VPAY_IOS_ENABLED === 'true',
    offerId: env.XQ_VPAY_OFFER_ID || '',
    appKey: env.XQ_VPAY_APP_KEY || '',
    productId: env.XQ_VPAY_PRODUCT_ID || '',
    secret: env.XQ_WECHAT_APP_SECRET || '',
    notifyToken: env.XQ_VPAY_NOTIFY_TOKEN || '',
    notifyAesKey: env.XQ_VPAY_NOTIFY_AES_KEY || '',
  }
}
function configured(config) {
  return !!(config.appid && config.offerId && config.appKey && config.productId && config.secret &&
    /^[A-Za-z0-9]{3,32}$/.test(config.notifyToken) && /^[A-Za-z0-9+/]{43}$/.test(config.notifyAesKey))
}
function requestJson(url, body) {
  return new Promise((resolve, reject) => {
    const request = https.request(url, {
      method: body ? 'POST' : 'GET', timeout: 8000,
      headers: body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {},
    }, (response) => {
      const chunks = []
      let length = 0
      response.on('data', (chunk) => {
        length += chunk.length
        if (length > 100000) request.destroy(new Error('response limit'))
        else chunks.push(chunk)
      })
      response.on('error', () => reject(paymentError('PAYMENT_SERVICE', '支付服务暂不可用，请稍后查询订单')))
      response.on('aborted', () => reject(paymentError('PAYMENT_SERVICE', '支付服务暂不可用，请稍后查询订单')))
      response.on('end', () => {
        try {
          if (response.statusCode !== 200) throw new Error('upstream status')
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
        } catch { reject(paymentError('PAYMENT_SERVICE', '支付服务暂不可用，请稍后查询订单')) }
      })
    })
    request.on('timeout', () => request.destroy(new Error('timeout')))
    request.on('error', () => reject(paymentError('PAYMENT_SERVICE', '支付服务暂不可用，请稍后查询订单')))
    if (body) request.write(body)
    request.end()
  })
}
function createPaymentProvider(config, request = requestJson) {
  let token = '', tokenExpiresAt = 0
  async function accessToken() {
    if (token && tokenExpiresAt > Date.now()) return token
    const result = await request('https://api.weixin.qq.com/cgi-bin/stable_token', JSON.stringify({
      grant_type: 'client_credential', appid: config.appid, secret: config.secret,
    }))
    if (!result.access_token || !Number.isFinite(result.expires_in))
      throw paymentError('PAYMENT_SERVICE', '支付服务配置异常，请联系维护者')
    token = result.access_token
    tokenExpiresAt = Date.now() + Math.max(0, result.expires_in - 120) * 1000
    return token
  }
  async function api(path, data, signed = true) {
    const body = JSON.stringify(data)
    const url = new URL('https://api.weixin.qq.com' + path)
    url.searchParams.set('access_token', await accessToken())
    if (signed) url.searchParams.set('pay_sig', hmac(config.appKey, path + '&' + body))
    const result = await request(url.toString(), body)
    if (result.errcode) {
      if ([40001, 40014, 42001].includes(result.errcode)) { token = ''; tokenExpiresAt = 0 }
      throw paymentError('PAYMENT_SERVICE', '支付结果暂未确认，请稍后查询订单')
    }
    return result
  }
  return {
    async session(code) {
      const url = new URL('https://api.weixin.qq.com/sns/jscode2session')
      for (const [key, value] of Object.entries({ appid: config.appid, secret: config.secret, js_code: code, grant_type: 'authorization_code' }))
        url.searchParams.set(key, value)
      const result = await request(url.toString())
      if (!result.openid || !result.session_key || result.errcode)
        throw paymentError('PAYMENT_AUTH', '支付登录已过期，请重新点击购买')
      return result
    },
    query: (order) => api('/xpay/query_order', { openid: order.openid, env: 0, order_id: order.id }),
    // Official API has no pay_sig parameter. Call only after durable fulfillment.
    delivered: (order) => api('/xpay/notify_provide_goods', { order_id: order.id, env: 0 }, false),
  }
}
function paymentData(config, order, sessionKey) {
  const signData = JSON.stringify({ offerId: config.offerId, buyQuantity: 1, env: 0,
    currencyType: 'CNY', productId: order.productId, goodsPrice: order.priceCents,
    outTradeNo: order.id, attach: order.id })
  return { mode: 'short_series_goods', signData,
    paySig: hmac(config.appKey, 'requestVirtualPayment&' + signData),
    signature: hmac(sessionKey, signData) }
}
module.exports = { hmac, paymentError, paymentConfig, configured, createPaymentProvider, paymentData }
