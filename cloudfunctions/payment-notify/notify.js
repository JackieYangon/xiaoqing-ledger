const crypto = require('node:crypto')
const { createMembership } = require('./membership')
const { paymentConfig } = require('./payment')

const signature = (...values) => crypto.createHash('sha1').update(values.sort().join('')).digest('hex')
const equalSignature = (actual, expected) => typeof actual === 'string' && /^[a-f0-9]{40}$/.test(actual) &&
  crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'))
function decrypt(ciphertext, config) {
  if (typeof ciphertext !== 'string' || ciphertext.length > 100000 || !/^[A-Za-z0-9+/]+=*$/.test(ciphertext)) throw Error('ciphertext')
  const key = Buffer.from(config.notifyAesKey + '=', 'base64')
  if (key.length !== 32) throw Error('key')
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, key.subarray(0, 16))
  decipher.setAutoPadding(false)
  const padded = Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()])
  const count = padded.at(-1)
  if (!count || count > 32 || padded.length < count || !padded.subarray(-count).every((b) => b === count)) throw Error('padding')
  const plain = padded.subarray(0, -count)
  if (plain.length < 20) throw Error('length')
  const length = plain.readUInt32BE(16)
  if (20 + length > plain.length || plain.subarray(20 + length).toString('utf8') !== config.appid) throw Error('appid')
  return JSON.parse(plain.subarray(20, 20 + length).toString('utf8'))
}
function encrypt(value, config) {
  const body = Buffer.from(JSON.stringify(value)), length = Buffer.alloc(4)
  length.writeUInt32BE(body.length)
  const plain = Buffer.concat([crypto.randomBytes(16), length, body, Buffer.from(config.appid)])
  const count = 32 - plain.length % 32
  const key = Buffer.from(config.notifyAesKey + '=', 'base64')
  const cipher = crypto.createCipheriv('aes-256-cbc', key, key.subarray(0, 16))
  cipher.setAutoPadding(false)
  const encrypted = Buffer.concat([cipher.update(Buffer.concat([plain, Buffer.alloc(count, count)])), cipher.final()]).toString('base64')
  const timestamp = String(Math.floor(Date.now() / 1000)), nonce = crypto.randomBytes(12).toString('hex')
  return { Encrypt: encrypted, MsgSignature: signature(config.notifyToken, timestamp, nonce, encrypted), TimeStamp: timestamp, Nonce: nonce }
}
function response(statusCode, body, json = false) {
  return { statusCode, headers: { 'Content-Type': json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  body: json ? JSON.stringify(body) : body, isBase64Encoded: false }
}
function createNotifyHandler(db, options = {}) {
  const config = options.config || paymentConfig(options.appid)
  const membership = options.membership || createMembership(db, { ...options, config })
  return async (event = {}) => {
    if (!config.appid || !/^[A-Za-z0-9]{3,32}$/.test(config.notifyToken) || !/^[A-Za-z0-9+/]{43}$/.test(config.notifyAesKey))
      return response(503, 'not configured')
    const query = event.queryStringParameters || {}
    if (typeof query.timestamp !== 'string' || !/^\d{1,16}$/.test(query.timestamp) ||
      typeof query.nonce !== 'string' || query.nonce.length > 100)
      return response(403, 'invalid signature')
    if (event.httpMethod === 'GET') {
      if (!equalSignature(query.signature, signature(config.notifyToken, query.timestamp, query.nonce)) ||
        typeof query.echostr !== 'string' || query.echostr.length > 1000) return response(403, 'invalid signature')
      return response(200, query.echostr)
    }
    if (event.httpMethod !== 'POST') return response(405, 'method not allowed')
    let payload
    try {
      if (typeof event.body !== 'string' || event.body.length > 150000) throw Error('body')
      const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body
      const body = JSON.parse(raw)
      if (typeof body.Encrypt !== 'string' ||
        !equalSignature(query.msg_signature, signature(config.notifyToken, query.timestamp, query.nonce, body.Encrypt)))
        throw Error('signature')
      payload = decrypt(body.Encrypt, config)
    } catch { return response(403, 'invalid encrypted notification') }
    try {
      const result = await membership.notify(payload)
      // WeChat allows a plain success acknowledgement in safe mode when no business response is required.
      return result ? response(200, encrypt(result, config), true) : response(200, 'success')
    } catch (error) {
      console.error('payment notification failed', error.code || 'SERVICE')
      // Verified events use the documented nonzero ErrCode with HTTP 200 to request a retry.
      return response(200, encrypt({ ErrCode: 1, ErrMsg: 'retry' }, config), true)
    }
  }
}
module.exports = { createNotifyHandler, signature, decrypt, encrypt }
