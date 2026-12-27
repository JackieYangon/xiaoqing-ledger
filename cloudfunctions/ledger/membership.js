const crypto = require('node:crypto')
const { readUser, ensureUser } = require('./users')
const { paymentConfig, configured, createPaymentProvider, paymentData, paymentError } = require('./payment')

const PRODUCT = Object.freeze({
  id: 'ad_free_month', name: 'VIP 月卡（免页内广告）', priceCents: 990, durationDays: 30, termsVersion: 1,
})
const DURATION = PRODUCT.durationDays * 86400000
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex')
const unwrap = (value) => value && Object.hasOwn(value, 'result') ? value.result : value
const reject = (code, message) => { throw paymentError(code, message) }
async function get(ref) {
  const response = await ref.get()
  const data = Array.isArray(response.data) ? response.data[0] : response.data
  if (!data) return null
  const { _id, ...value } = data
  return value
}
function membershipOf(user, now) {
  const membership = user?.membership
  if (membership && (membership.plan !== PRODUCT.id ||
    !Number.isSafeInteger(membership.expiresAt) || !Array.isArray(membership.grants)))
    reject('MEMBERSHIP_DATA', '会员资料异常，请联系维护者处理')
  const expiresAt = membership?.expiresAt || null
  return { active: expiresAt !== null && expiresAt > now, expiresAt, plan: membership?.plan || null }
}
function currentGrants(user, now) {
  membershipOf(user, now)
  const grants = user.membership?.grants || []
  let previousEnd = 0
  for (const g of grants) {
    if (!g || typeof g.orderId !== 'string' || !Number.isSafeInteger(g.startAt) ||
      !Number.isSafeInteger(g.endAt) || g.endAt <= g.startAt || g.startAt < previousEnd)
      reject('MEMBERSHIP_DATA', '会员资料异常，请联系维护者处理')
    previousEnd = g.endAt
  }
  return grants.filter((g) => g.endAt > now).map((g) => ({ ...g }))
}
function publicOrder(order) {
  return { id: order.id, status: order.status, priceCents: order.priceCents,
    durationDays: PRODUCT.durationDays, createdAt: order.createdAt,
    paidAt: order.paidAt || null, expiresAt: order.expiresAt || null,
    refundedCents: order.refundedCents || 0 }
}
function checkOrderId(id) {
  if (typeof id !== 'string' || !/^m[a-f0-9]{31}$/.test(id)) reject('VALIDATION', '订单编号无效')
}
function createMembership(db, options = {}) {
  const config = options.config || paymentConfig(options.appid)
  const provider = options.provider || createPaymentProvider(config)
  const now = options.now || Date.now
  const orders = db.collection('xq_orders')
  async function status(owner) {
    const user = await ensureUser(db, owner)
    const serverTime = now()
    const paymentAvailable = config.enabled && configured(config)
    return { membership: membershipOf(user, serverTime), product: PRODUCT,
      paymentAvailable, iosPaymentAvailable: paymentAvailable && config.iosEnabled, serverTime }
  }
  async function ownedOrder(owner, id) {
    checkOrderId(id)
    const order = await get(orders.doc(id))
    if (!order || order.owner !== owner) reject('NOT_FOUND', '订单不存在')
    return order
  }
  async function create(owner, context, args) {
    if (!config.enabled || !configured(config)) reject('PAYMENT_UNAVAILABLE', 'VIP 月卡暂未开放购买，已有权益不受影响')
    if (!context?.OPENID || hash(config.appid + ':' + context.OPENID) !== owner)
      reject('FORBIDDEN', '请在小青账本微信小程序内购买')
    if (!/^[a-zA-Z0-9_-]{12,100}$/.test(args.requestId || '')) reject('VALIDATION', '购买请求无效')
    const id = 'm' + hash(owner + ':' + args.requestId).slice(0, 31)
    const existing = await get(orders.doc(id))
    if (existing) return { orderId: id, order: publicOrder(existing), payData: null }
    if (typeof args.code !== 'string' || !args.code || args.code.length > 256) reject('VALIDATION', '支付登录凭证无效')
    const session = await provider.session(args.code)
    if (session.openid !== context.OPENID) reject('PAYMENT_AUTH', '支付账号与登录账号不一致，请重新登录')
    const result = unwrap(await db.runTransaction(async (tx) => {
      const ref = tx.collection('xq_orders').doc(id)
      const previous = await get(ref)
      const user = await readUser(tx, owner)
      if (previous) return { created: false, order: previous }
      const grants = currentGrants(user, now())
      if (grants.length >= 120) reject('LIMIT', '已购买的有效期较长，请临近到期时再续费')
      const createdAt = Math.max(now(), (user.paymentLastCreatedAt || 0) + 1)
      const attempts = now() - (user.paymentWindowAt || 0) < 60000 ? (user.paymentWindowCount || 0) : 0
      if (attempts >= 5) reject('LIMIT', '购买操作频繁，请稍后重试')
      const order = { id, type: 'membership', owner, openid: context.OPENID, productId: config.productId,
        priceCents: PRODUCT.priceCents, durationMs: DURATION, currency: 'CNY', env: 0,
        createdAt, status: 'pending', refundedCents: 0, queryAfter: createdAt, paymentSync: true }
      user.paymentLastCreatedAt = createdAt
      user.paymentWindowAt = attempts ? user.paymentWindowAt : now()
      user.paymentWindowCount = attempts + 1
      await ref.set({ data: order })
      await tx.collection('xq_users').doc(owner).set({ data: user })
      return { created: true, order }
    }))
    return { orderId: id, order: publicOrder(result.order),
      payData: result.created ? paymentData(config, result.order, session.session_key) : null }
  }
  async function fulfill(id, evidence) {
    checkOrderId(id)
    return unwrap(await db.runTransaction(async (tx) => {
      const ref = tx.collection('xq_orders').doc(id), order = await get(ref)
      if (!order || evidence.openid !== order.openid || evidence.priceCents !== order.priceCents ||
        evidence.env !== order.env || evidence.productId !== order.productId || evidence.quantity !== 1 ||
        typeof evidence.wxOrderId !== 'string' || !evidence.wxOrderId)
        reject('PAYMENT_MISMATCH', '付款信息与订单不一致')
      if (evidence.wxOrderId && order.wxOrderId && evidence.wxOrderId !== order.wxOrderId)
        reject('PAYMENT_MISMATCH', '付款单号不一致')
      const marker = evidence.wxOrderId ? tx.collection('xq_requests').doc('vpay_' + hash(evidence.wxOrderId)) : null
      const receipt = marker ? await get(marker) : null
      if (receipt && receipt.orderId !== id) reject('PAYMENT_MISMATCH', '付款单号已关联其他订单')
      const user = await readUser(tx, order.owner)
      if (order.status === 'refunded') return order
      if (order.status === 'paid') {
        if (evidence.needsDeliveryNotice) {
          order.paymentSync = true
          await ref.set({ data: order })
        }
        return order
      }
      if (order.status !== 'pending') reject('PAYMENT_MISMATCH', '订单状态不能发放权益')
      const grants = currentGrants(user, now())
      const startAt = Math.max(now(), grants.at(-1)?.endAt || 0)
      const remaining = Math.max(0, order.durationMs - Math.floor(order.durationMs * order.refundedCents / order.priceCents))
      if (remaining > 0) grants.push({ orderId: id, startAt, endAt: startAt + remaining })
      user.membership = { plan: PRODUCT.id, expiresAt: grants.at(-1)?.endAt || now(), grants }
      user.updatedAt = new Date(now()).toISOString()
      order.status = order.refundedCents === order.priceCents ? 'refunded' : 'paid'
      order.paidAt = evidence.paidAt || now()
      order.expiresAt = startAt + remaining
      order.paymentSync = !!evidence.needsDeliveryNotice
      if (evidence.wxOrderId) order.wxOrderId = evidence.wxOrderId
      await tx.collection('xq_users').doc(order.owner).set({ data: user })
      await ref.set({ data: order })
      if (marker) await marker.set({ data: { orderId: id } })
      return order
    }))
  }
  async function queryPayment(order) {
    const { order: result } = await provider.query(order)
    if (!result || result.order_id !== order.id || result.order_fee !== order.priceCents ||
        result.env_type !== 1 || ![0, 7].includes(result.order_type))
      reject('PAYMENT_MISMATCH', '查单结果与订单不一致，请联系维护者')
    return result
  }
  async function refund(event) {
    const id = event.MchOrderId
    checkOrderId(id)
    if (!Number.isInteger(event.RetCode)) reject('VALIDATION', '退款结果无效')
    if (event.Env !== undefined && event.Env !== 0) reject('PAYMENT_MISMATCH', '退款环境不一致')
    if (event.RetCode !== 0) return
    if (typeof event.WxRefundId !== 'string' || !event.WxRefundId || !event.MchRefundId ||
      typeof event.WxOrderId !== 'string' || !event.WxOrderId ||
      !Number.isSafeInteger(event.RefundFee) || event.RefundFee <= 0)
      reject('VALIDATION', '退款信息无效')
    // 旧通知曾把微信支付商户单号记入 wxOrderId。仅在查单确认两个编号属于同一笔订单时兼容。
    const original = await get(orders.doc(id))
    if (!original || original.openid !== event.OpenId) reject('PAYMENT_MISMATCH', '退款账号不一致')
    let legacyChannel
    if (original.wxOrderId && original.wxOrderId !== event.WxOrderId) {
      const result = await queryPayment(original)
      if (result.channel_order_id !== original.wxOrderId || result.wx_order_id !== event.WxOrderId)
        reject('PAYMENT_MISMATCH', '退款单号与支付订单不一致')
      legacyChannel = result.channel_order_id
    }
    await db.runTransaction(async (tx) => {
      const ref = tx.collection('xq_orders').doc(id), order = await get(ref)
      const receiptRef = tx.collection('xq_requests').doc('vrefund_' + hash(event.WxRefundId))
      const receipt = await get(receiptRef)
      if (!order || order.openid !== event.OpenId ||
          (order.wxOrderId && event.WxOrderId !== order.wxOrderId && order.wxOrderId !== legacyChannel))
        reject('PAYMENT_MISMATCH', '退款信息与订单不一致')
      if (receipt) {
        if (receipt.orderId !== id || receipt.cents !== event.RefundFee) reject('PAYMENT_MISMATCH', '退款通知不一致')
        return
      }
      if (order.refundedCents + event.RefundFee > order.priceCents) reject('PAYMENT_MISMATCH', '退款金额超出订单')
      const user = await readUser(tx, order.owner)
      const grants = currentGrants(user, now())
      const previousRefund = order.refundedCents
      order.refundedCents += event.RefundFee
      const revoke = Math.floor(order.durationMs * order.refundedCents / order.priceCents) -
        Math.floor(order.durationMs * previousRefund / order.priceCents)
      const index = grants.findIndex((g) => g.orderId === id)
      if (index >= 0) {
        const grant = grants[index]
        const removed = Math.min(revoke, grant.endAt - Math.max(now(), grant.startAt))
        grant.endAt -= removed
        // Only this order's unconsumed duration is removed; later paid months keep their full duration.
        for (let i = index + 1; i < grants.length; i++) {
          grants[i].startAt -= removed
          grants[i].endAt -= removed
        }
      }
      const active = grants.filter((g) => g.endAt > Math.max(now(), g.startAt))
      if (user.membership) user.membership = { plan: PRODUCT.id, expiresAt: active.at(-1)?.endAt || now(), grants: active }
      user.updatedAt = new Date(now()).toISOString()
      if (order.refundedCents === order.priceCents) order.status = 'refunded'
      if (order.status === 'refunded') order.paymentSync = false
      order.refundedAt = now()
      await tx.collection('xq_users').doc(order.owner).set({ data: user })
      await ref.set({ data: order })
      await receiptRef.set({ data: { orderId: id, cents: event.RefundFee, merchantRefundId: event.MchRefundId, createdAt: now() } })
    })
  }
  async function reconcile(order, force = false) {
    if (!configured(config) || order.status === 'refunded' || order.status === 'closed') return order
    const claimed = unwrap(await db.runTransaction(async (tx) => {
      const ref = tx.collection('xq_orders').doc(order.id), latest = await get(ref)
      if (latest.lastQueriedAt && latest.lastQueriedAt + 5000 > now()) return false
      if (!force && latest.queryAfter > now()) return false
      latest.lastQueriedAt = now()
      latest.queryAfter = now() + 300000
      await ref.set({ data: latest })
      return true
    }))
    if (!claimed) return get(orders.doc(order.id))
    const result = await queryPayment(order)
    if (result.status === 2) {
      if (!Number.isSafeInteger(result.paid_fee) || result.paid_fee !== order.priceCents || !result.wx_order_id)
        reject('PAYMENT_MISMATCH', '付款金额或单号异常')
      const fulfilled = await fulfill(order.id, { openid: order.openid, priceCents: result.order_fee, env: 0,
        productId: order.productId, quantity: 1, wxOrderId: result.wx_order_id,
        paidAt: Number.isSafeInteger(result.paid_time) ? result.paid_time * 1000 : now(), needsDeliveryNotice: true })
      if (fulfilled.status === 'paid') await provider.delivered(order)
    }
    await db.runTransaction(async (tx) => {
      const ref = tx.collection('xq_orders').doc(order.id), latest = await get(ref)
      if (result.status === 6 && latest.status === 'pending') latest.status = 'closed'
      if (result.status === 6 || result.status === 2 || result.status === 4 && latest.status === 'paid') latest.paymentSync = false
      latest.queryAfter = now() + 300000
      latest.lastQueriedAt = now()
      await ref.set({ data: latest })
    })
    return get(orders.doc(order.id))
  }
  async function handle(event, owner, context) {
    const args = event.args || {}
    if (event.action === 'membershipStatus') return status(owner)
    if (event.action === 'membershipCreateOrder') return create(owner, context, args)
    if (event.action === 'membershipOrder') {
      const order = await ownedOrder(owner, args.orderId)
      let latest = order, syncPending = false
      try { latest = await reconcile(order, order.status === 'pending') } catch { syncPending = true }
      return { order: publicOrder(latest), ...(await status(owner)), syncPending }
    }
    if (event.action === 'membershipOrders') {
      if (args.before !== undefined && (!Number.isSafeInteger(args.before) || args.before <= 0)) reject('VALIDATION', '分页参数无效')
      const where = { owner, type: 'membership' }
      if (args.before) where.createdAt = db.command.lte(args.before - 1)
      const result = await orders.where(where).orderBy('createdAt', 'desc').limit(20).get()
      return { orders: result.data.map(publicOrder), nextBefore: result.data.length === 20 ? result.data.at(-1).createdAt : null }
    }
    reject('VALIDATION', '不支持的会员操作')
  }
  // Called only by the dedicated HTTP handler after signature verification and decryption.
  async function notify(event) {
    if (event.MsgType !== 'event') reject('VALIDATION', '通知类型无效')
    if (event.Event === 'xpay_goods_deliver_notify') {
      if (event.Env !== 0) reject('PAYMENT_MISMATCH', '支付环境不一致')
      const goods = event.GoodsInfo || {}
      if (goods.ActualPrice !== PRODUCT.priceCents || goods.OrigPrice !== PRODUCT.priceCents)
        reject('PAYMENT_MISMATCH', '付款金额不一致')
      checkOrderId(event.OutTradeNo)
      const order = await get(orders.doc(event.OutTradeNo))
      if (!order || order.openid !== event.OpenId || order.productId !== goods.ProductId || goods.Quantity !== 1)
        reject('PAYMENT_MISMATCH', '付款信息不一致')
      if (order.status === 'refunded') return
      // 渠道商户单号、微信支付交易号和微信内部单号是不同字段。与主动查单统一用内部单号去重。
      const result = await queryPayment(order)
      const channel = event.WeChatPayInfo
      if (result.paid_fee !== order.priceCents || ![2, 3, 4].includes(result.status) || !result.wx_order_id ||
          (channel?.MchOrderNo && result.channel_order_id && channel.MchOrderNo !== result.channel_order_id) ||
          (channel?.TransactionId && result.wxpay_order_id && channel.TransactionId !== result.wxpay_order_id))
        reject('PAYMENT_MISMATCH', '付款信息尚未确认')
      if (order.status === 'paid' && order.wxOrderId && order.wxOrderId === result.channel_order_id) return
      await fulfill(event.OutTradeNo, { openid: event.OpenId, priceCents: goods.ActualPrice, env: event.Env,
        productId: goods.ProductId, quantity: goods.Quantity, wxOrderId: result.wx_order_id,
        paidAt: Number.isSafeInteger(event.WeChatPayInfo?.PaidTime) ? event.WeChatPayInfo.PaidTime * 1000 : now() })
      return
    }
    if (event.Event === 'xpay_refund_notify') return refund(event)
    if (event.Event === 'xpay_complaint_notify') {
      const order = await get(orders.doc(event.MchOrderId || 'invalid'))
      if (!order || order.openid !== event.OpenId) reject('NOT_FOUND', '订单不存在')
      await db.runTransaction(async (tx) => {
        const ref = tx.collection('xq_orders').doc(order.id), latest = await get(ref)
        latest.complaintAt = now()
        await ref.set({ data: latest })
      })
      return
    }
    reject('VALIDATION', '不支持的支付通知')
  }
  async function reconcilePending() {
    if (!configured(config)) return { checked: 0, failed: 0 }
    const result = await orders.where({ paymentSync: true, queryAfter: db.command.lte(now()) })
      .orderBy('queryAfter', 'asc').limit(20).get()
    let failed = 0
    for (const order of result.data) {
      try { await reconcile(order) } catch {
        failed++
        // Advance failed requests too so an old abandoned order cannot starve later purchases.
        await db.runTransaction(async (tx) => {
          const ref = tx.collection('xq_orders').doc(order.id), latest = await get(ref)
          latest.queryAfter = now() + 3600000
          await ref.set({ data: latest })
        })
      }
    }
    return { checked: result.data.length, failed }
  }
  return { handle, notify, reconcilePending, status }
}
module.exports = { PRODUCT, DURATION, membershipOf, createMembership }
