require('../scripts/build-payment-notify.cjs')
process.env.XQ_APP_ID = 'wx0000000000000000'
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const { mockDB } = require('./mock-db.cjs')
const { createMembership, DURATION } = require('../cloudfunctions/ledger/membership')
const { paymentConfig, paymentData, hmac, createPaymentProvider } = require('../cloudfunctions/ledger/payment')
const { createHandler, APP_ID } = require('../cloudfunctions/ledger/handler')
const { createNotifyHandler, encrypt, decrypt, signature } = require('../cloudfunctions/payment-notify/notify')
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex')
const config = { appid: APP_ID, enabled: true, iosEnabled: true, offerId: 'test-offer', appKey: 'synthetic-key',
  productId: 'test-adfree', secret: 'synthetic-secret', notifyToken: 'TestToken',
  notifyAesKey: Buffer.alloc(32, 9).toString('base64').slice(0, -1) }
const A = { OPENID: 'alice', APPID: APP_ID }, B = { OPENID: 'bob', APPID: APP_ID }
const owner = hash(APP_ID + ':alice'), other = hash(APP_ID + ':bob')
let tick = Date.parse('2026-12-05T00:00:00Z'), sequence = 0, sessionOwner = 'alice', queryCount = 0
const db = mockDB(), responses = new Map()
let deliveryFails = false
const provider = {
  session: async () => ({ openid: sessionOwner, session_key: 'session-secret' }),
  query: async (order) => { queryCount++; return responses.get(order.id) || { order: { order_id: order.id,
    order_fee: 990, paid_fee: 990, env_type: 1, order_type: 0, status: 1, wx_order_id: 'wx-' + order.id } } },
  delivered: async () => { if (deliveryFails) throw Error('network') },
}
const service = createMembership(db, { config, provider, now: () => tick })
const call = (action, args = {}, id = owner, context = A) => service.handle({ action, args }, id, context)
const purchase = () => call('membershipCreateOrder', { code: 'fresh-code', requestId: 'purchase_request_' + ++sequence })
const delivery = (id, overrides = {}) => ({ MsgType: 'event', Event: 'xpay_goods_deliver_notify', Env: 0,
  OpenId: 'alice', OutTradeNo: id, GoodsInfo: { ProductId: config.productId, Quantity: 1, ActualPrice: 990, OrigPrice: 990 },
  WeChatPayInfo: { MchOrderNo: 'wx-' + id, PaidTime: Math.floor(tick / 1000) }, ...overrides })
const refund = (id, amount = 990, n = ++sequence) => ({ MsgType: 'event', Event: 'xpay_refund_notify', OpenId: 'alice',
  MchOrderId: id, WxOrderId: 'wx-' + id, MchRefundId: 'refund-' + n, WxRefundId: 'wx-refund-' + n,
  RetCode: 0, RefundFee: amount })
const paidQuery = (id, status = 2) => ({ order: { order_id: id, order_fee: 990, paid_fee: 990,
  env_type: 1, order_type: 0, status, wx_order_id: 'wx-' + id, paid_time: Math.floor(tick / 1000) } })
;(async () => {
  // Exact signatures from the official WeChat reference vector.
  const sample = '{"openid": "xxx", "user_ip": "127.0.0.1", "env": 0}'
  assert.equal(hmac('12345', '/xpay/query_user_balance&' + sample), 'c37809f27c6d7fd1837ad2500a04512b66b34fd793a39a385fade56dca89a4b5')
  assert.equal(hmac('9hAb/NEYUlkaMBEsmFgzig==', sample), '089d9e8dc5d308977360c4b79ec600a93d736802802a807d634192328032f6c7')
  // Public sample from the official message-push guide; not a real deployment key.
  const officialCipher = '+qdx1OKCy+5JPCBFWw70tm0fJGb2Jmeia4FCB7kao+/Q5c/ohsOzQHi8khUOb05JCpj0JB4RvQMkUyus8TPxLKJGQqcvZqzDpVzazhZv6JsXUnnR8XGT740XgXZUXQ7vJVnAG+tE8NUd4yFyjPy7GgiaviNrlCTj+l5kdfMuFUPpRSrfMZuMcp3Fn2Pede2IuQrKEYwKSqFIZoNqJ4M8EajAsjLY2km32IIjdf8YL/P50F7mStwntrA2cPDrM1kb6mOcfBgRtWygb3VIYnSeOBrebufAlr7F9mFUPAJGj04='
  assert.equal(signature('AAAAA', '1714112445', '415670741', officialCipher), '046e02f8204d34f8ba5fa3b1db94908f3df2e9b3')
  assert.equal(decrypt(officialCipher, { appid: 'wxba5fad812f8e6fb9', notifyAesKey: 'A'.repeat(43) }).debug_str, 'hello world')
  assert.equal(signature('AAAAA', '1714036504', '1514711492'), 'f464b24fc39322e44b38aa78f5edd27bd1441696')
  assert.equal(paymentConfig(APP_ID, { XQ_VPAY_ENABLED: 'true' }).enabled, false)
  assert.equal((await createMembership(db, { config: { ...config, enabled: false } }).status(owner)).paymentAvailable, false)
  await assert.rejects(createMembership(db, { config: { ...config, enabled: false } }).handle({ action: 'membershipCreateOrder', args: {} }, owner, A))
  const empty = await call('membershipStatus')
  assert.deepEqual(empty.membership, { active: false, expiresAt: null, plan: null })
  sessionOwner = 'bob'
  await assert.rejects(purchase(), /支付账号/)
  sessionOwner = 'alice'
  const first = await purchase()
  assert.equal(first.order.priceCents, 990)
  const params = JSON.parse(first.payData.signData)
  assert.equal(params.goodsPrice, 990)
  assert.equal(params.buyQuantity, 1)
  assert.equal(first.payData.signature, hmac('session-secret', first.payData.signData))
  assert.equal(JSON.stringify(first).includes('session-secret'), false)
  const duplicate = await call('membershipCreateOrder', { requestId: 'purchase_request_' + sequence })
  assert.equal(duplicate.orderId, first.orderId)
  assert.equal(duplicate.payData, null)
  await assert.rejects(call('membershipOrder', { orderId: first.orderId }, other, B), /订单不存在/)
  for (const overrides of [ { Env: 1 }, { OpenId: 'bob' }, { GoodsInfo: { ProductId: config.productId, Quantity: 2, ActualPrice: 990, OrigPrice: 990 } },
    { GoodsInfo: { ProductId: 'wrong', Quantity: 1, ActualPrice: 990, OrigPrice: 990 } },
    { GoodsInfo: { ProductId: config.productId, Quantity: 1, ActualPrice: 1, OrigPrice: 990 } } ])
    await assert.rejects(service.notify(delivery(first.orderId, overrides)))
  assert.equal((await call('membershipStatus')).membership.active, false)
  db.setFail(true)
  await assert.rejects(service.notify(delivery(first.orderId)))
  db.setFail(false)
  assert.equal((await call('membershipStatus')).membership.active, false)
  await Promise.all([service.notify(delivery(first.orderId)), service.notify(delivery(first.orderId))])
  assert.equal((await call('membershipStatus')).membership.expiresAt, tick + DURATION)
  const second = await purchase()
  await service.notify(delivery(second.orderId))
  assert.equal((await call('membershipStatus')).membership.expiresAt, tick + 2 * DURATION)
  const originalTick = tick
  tick += 10 * 86400000
  const ref = refund(first.orderId)
  await Promise.all([service.notify(ref), service.notify(ref)])
  // Revoke only the first month's remaining 20 days; preserve the second full 30 days.
  assert.equal((await call('membershipStatus')).membership.expiresAt, tick + DURATION)
  const partial = refund(second.orderId, 495)
  await service.notify(partial)
  await service.notify(partial)
  assert.equal((await call('membershipStatus')).membership.expiresAt, tick + DURATION / 2)
  await service.notify(refund(second.orderId, 495))
  assert.equal((await call('membershipStatus')).membership.active, false)
  await service.notify(delivery(first.orderId))
  assert.equal((await call('membershipStatus')).membership.active, false)
  // Refund-before-delivery must not resurrect the entitlement.
  const third = await purchase()
  await service.notify(refund(third.orderId))
  await service.notify(delivery(third.orderId))
  await service.notify(delivery(third.orderId, { WeChatPayInfo: undefined }))
  assert.equal((await call('membershipStatus')).membership.active, false)
  // An expired old order's refund must not debit a new paid month.
  const expired = await purchase()
  await service.notify(delivery(expired.orderId))
  tick += DURATION + 1000
  const fresh = await purchase()
  await service.notify(delivery(fresh.orderId))
  await service.notify(refund(expired.orderId))
  assert.equal((await call('membershipStatus')).membership.expiresAt, tick + DURATION)
  // Query-only fulfillment and delivery acknowledgement recovery.
  const queried = await purchase()
  responses.set(queried.orderId, paidQuery(queried.orderId))
  deliveryFails = true
  await call('membershipOrder', { orderId: queried.orderId })
  assert.equal((await db.collection('xq_orders').doc(queried.orderId).get()).data.paymentSync, true)
  const expected = tick + 2 * DURATION
  assert.equal((await call('membershipStatus')).membership.expiresAt, expected)
  tick += 300001
  deliveryFails = false
  await service.reconcilePending()
  assert.equal((await db.collection('xq_orders').doc(queried.orderId).get()).data.paymentSync, false)
  assert.equal((await call('membershipStatus')).membership.expiresAt, expected)
  // Pending refresh calls cannot flood the provider.
  const pending = await purchase(), count = queryCount
  await call('membershipOrder', { orderId: pending.orderId })
  await call('membershipOrder', { orderId: pending.orderId })
  assert.equal(queryCount, count + 1)
  // An iOS notification without WeChatPayInfo obtains a platform id from trusted query_order.
  tick += 60001
  const ios = await purchase()
  responses.set(ios.orderId, { order: { ...paidQuery(ios.orderId).order, order_type: 7 } })
  await service.notify(delivery(ios.orderId, { WeChatPayInfo: undefined }))
  assert.equal((await db.collection('xq_orders').doc(ios.orderId).get()).data.status, 'paid')
  const list = await call('membershipOrders')
  assert.ok(list.orders.length >= 1)
  assert.equal(JSON.stringify(list).includes('openid'), false)
  assert.deepEqual((await call('membershipOrders', {}, other, B)).orders, [])
  // Authenticated ledger API does not expose the internal notification processor.
  const handler = createHandler(db, { membership: { config, provider, now: () => tick } })
  const login = await handler({ action: 'login' }, A)
  const paused = await handler({ action: 'membershipCreateOrder', token: login.token, accountId: owner }, A)
  assert.equal(paused.code, 'UNAVAILABLE', 'old clients cannot create new orders')
  const denied = await handler({ action: 'membershipStatus', token: login.token, accountId: other }, A)
  assert.equal(denied.code, 'AUTH')
  const fake = await handler({ ...delivery(first.orderId), action: 'membershipDeliver', token: login.token, accountId: owner }, A)
  assert.equal(fake.ok, false)
  // Notification endpoint only accepts a correctly signed, encrypted message for this AppID.
  const http = createNotifyHandler(db, { config, membership: service })
  const verifyQuery = { timestamp: '1714036504', nonce: '1514711492', echostr: 'check' }
  verifyQuery.signature = signature(config.notifyToken, verifyQuery.timestamp, verifyQuery.nonce)
  assert.equal((await http({ httpMethod: 'GET', queryStringParameters: verifyQuery })).body, 'check')
  async function post(payload, encryptionConfig = config, mutate = (v) => v) {
    const envelope = encrypt(payload, encryptionConfig)
    return http(mutate({ httpMethod: 'POST', queryStringParameters: { timestamp: envelope.TimeStamp, nonce: envelope.Nonce,
      msg_signature: envelope.MsgSignature }, body: JSON.stringify({ Encrypt: envelope.Encrypt }) }))
  }
  assert.equal((await post(delivery(ios.orderId))).body, 'success')
  const mismatchReply = await post(delivery(ios.orderId, { Env: 1 }))
  assert.equal(mismatchReply.statusCode, 200)
  assert.equal(decrypt(JSON.parse(mismatchReply.body).Encrypt, config).ErrCode, 1)
  assert.equal((await post(delivery(ios.orderId), config, (v) => ({ ...v, body: JSON.stringify(delivery(ios.orderId)) }))).statusCode, 403)
  assert.equal((await post(delivery(ios.orderId), { ...config, appid: 'wxanother' })).statusCode, 403)
  assert.equal((await post(delivery(ios.orderId), config, (v) => ({ ...v, queryStringParameters: { ...v.queryStringParameters, msg_signature: '0'.repeat(40) } }))).statusCode, 403)
  // Provider request mapping uses trusted account and an exact byte-for-byte signed JSON body.
  const calls = []
  const api = createPaymentProvider(config, async (url, body) => {
    calls.push({ url, body })
    if (url.includes('stable_token')) return { access_token: 'synthetic-token', expires_in: 7200 }
    return { errcode: 0, order: {} }
  })
  await api.query({ id: first.orderId, openid: 'alice' })
  const sent = calls.at(-1), u = new URL(sent.url)
  assert.equal(u.searchParams.get('pay_sig'), hmac(config.appKey, '/xpay/query_order&' + sent.body))
  assert.deepEqual(JSON.parse(sent.body), { openid: 'alice', env: 0, order_id: first.orderId })
  await api.delivered({ id: first.orderId })
  assert.equal(new URL(calls.at(-1).url).searchParams.has('pay_sig'), false)
  console.log('PASS membership: signed orders, account isolation, durable fulfillment, renewals, refunds, expiry, query recovery and encrypted callbacks')
})().catch((error) => { console.error(error); process.exit(1) })
