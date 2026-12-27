const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const vue = require('vue')
const planModule = {}
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/config/membership.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { exports: planModule })
const product = { id: 'ad_free_month', priceCents: 990, durationDays: 30, termsVersion: 1 }
function fixture(enabled = true, hasConfiguredAds = true, device = { platform: 'android' }) {
  const listeners = { reset: [], ready: [], foreground: [] }, storage = new Map(), calls = []
  const currentUser = vue.ref({ accountId: 'a'.repeat(64) }), authenticated = vue.ref(true)
  let paid = false, statusReply, handler, payOutcome = 'success', loginCalls = 0, payCalls = 0
  const timers = new Map()
  let timerId = 0, elapsed = 0
  const status = (active = false) => ({ ok: true, accountId: currentUser.value?.accountId,
    membership: { active, expiresAt: active ? 100000 : null }, serverTime: 1000,
    paymentAvailable: true, iosPaymentAvailable: true, product })
  const order = () => ({ id: 'order1', status: paid ? 'paid' : 'pending', priceCents: 990, durationDays: 30, createdAt: 1000 })
  const auth = {
    currentUser, authenticated, ensureSession: async () => authenticated.value,
    onSessionReset: fn => listeners.reset.push(fn), onSessionReady: fn => listeners.ready.push(fn),
    onForegroundCheck: fn => listeners.foreground.push(fn),
    authenticatedCall: async event => {
      calls.push(event)
      // Match the cloud handler identity requirement for every membership action.
      if (event.accountId !== currentUser.value?.accountId) return { ok: false, code: 'AUTH', message: 'identity mismatch' }
      const override = handler?.(event)
      if (override !== undefined) return override
      if (event.action === 'membershipStatus') return statusReply || status()
      if (event.action === 'membershipCreateOrder') return { ok: true, orderId: 'order1', payData: { signData: 'signed' } }
      if (event.action === 'membershipOrder') return { ...status(paid), order: order() }
      if (event.action === 'membershipOrders') return { ok: true, orders: [order()], nextBefore: null }
      throw Error('Unexpected action')
    },
  }
  const uni = {
    getSystemInfoSync: () => device,
    getStorageSync: key => storage.get(key), setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key),
    login: opts => { loginCalls++; opts.success({ code: 'test-code' }) },
    showModal: opts => opts.success({ confirm: false }),
  }
  const wx = { requestVirtualPayment: opts => { payCalls++; payOutcome === 'success' ? opts.success() : opts.fail({ errMsg: 'cancel' }) } }
  const source = fs.readFileSync('src/services/membership.ts', 'utf8')
    .replace(/\/\/ #ifndef MP-WEIXIN[\s\S]*?\/\/ #endif/g, '')
    .replace(/\/\/ #ifdef MP-WEIXIN|\/\/ #endif/g, '')
  const exports = {}
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, {
    exports, require: name => {
      if (name === 'vue') return vue
      if (name === './auth') return auth
      if (name === './cloud-transport') return { cloudEnabled: true }
      if (name === '@/config/cloud') return { CLOUD_ENV: 'test' }
      if (name === '@/config/features') return { MEMBERSHIP_ENABLED: enabled }
      if (name === '@/config/membership') return planModule
      if (name === '@/config/ads') return { hasConfiguredAds }
      throw Error(name)
    }, uni, wx, console, Date, Math, JSON, Map, Error, Promise,
    setTimeout: (fn, ms) => {
      const id = ++timerId
      if (ms === 1500) Promise.resolve().then(() => { elapsed += ms; fn() })
      else timers.set(id, fn)
      return id
    },
    clearTimeout: id => timers.delete(id),
  })
  return { api: exports, calls, storage, currentUser, authenticated, listeners, timers, uni, wx, elapsed: () => elapsed,
    status, order, setStatus: value => { statusReply = value }, setHandler: value => { handler = value },
    setPaid: value => { paid = value }, cancelPayment: () => { payOutcome = 'cancel' },
    loginCalls: () => loginCalls, payCalls: () => payCalls,
  }
}
;(async () => {
  const smart = fixture(false, false)
  smart.api.initializeMembership()
  assert.equal(smart.listeners.ready.length, 0)
  assert.equal(smart.calls.length, 0)
  const paused = fixture(false)
  paused.authenticated.value = false
  paused.api.initializeMembership()
  paused.api.initializeMembership()
  assert.equal(paused.listeners.ready.length, 1)
  paused.authenticated.value = true
  paused.listeners.ready[0]()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(paused.api.shouldShowAds.value, true)
  await paused.listeners.foreground[0](false)
  assert.equal(paused.api.shouldShowAds.value, false)
  paused.setStatus(paused.status(true))
  await paused.listeners.foreground[0](true)
  assert.equal(paused.api.shouldShowAds.value, false)
  assert.equal(paused.api.adFree.value, true)
  assert.equal(paused.api.canPurchase.value, false)
  await assert.rejects(paused.api.purchaseMembership(), /会员功能暂未开放/)
  assert.equal(paused.payCalls(), 0)
  const noAds = fixture(true, false)
  await noAds.api.refreshMembership()
  assert.equal(noAds.api.canPurchase.value, false, 'smart mode cannot sell a pass')
  const changed = fixture()
  for (const field of ['id', 'priceCents', 'durationDays', 'termsVersion']) {
    changed.setStatus({ ...changed.status(true), product: { ...product, [field]: 'different' } })
    await changed.api.refreshMembership()
    assert.equal(changed.api.adFree.value, true, 'new terms do not revoke previous grants')
    assert.equal(changed.api.canPurchase.value, false, field)
    await assert.rejects(changed.api.purchaseMembership(), /商品信息/)
  }
  assert.equal(changed.loginCalls(), 0)
  changed.setPaid(true)
  assert.equal((await changed.api.checkMembershipOrder('order1')).status, 'paid')
  const apple = { platform: 'ios', version: '8.0.68', system: 'iOS 15.0' }
  for (const [device, reason] of [
    [{ ...apple, version: '8.0.67' }, /8\.0\.68/],
    [{ ...apple, system: 'iOS 14.8' }, /iOS 15/],
  ]) {
    const outdated = fixture(true, true, device)
    outdated.setStatus(outdated.status(true))
    await outdated.api.refreshMembership()
    assert.equal(outdated.api.canPurchase.value, false)
    assert.match(outdated.api.purchaseUnavailableReason.value, reason)
    assert.equal(outdated.api.shouldShowAds.value, false)
  }
  const supported = fixture(true, true, apple)
  await supported.api.refreshMembership()
  assert.equal(supported.api.canPurchase.value, true)
  supported.setStatus({ ...supported.status(), iosPaymentAvailable: false })
  await supported.api.refreshMembership()
  assert.equal(supported.api.canPurchase.value, false)
  const f = fixture(), s = f.api
  assert.equal(s.shouldShowAds.value, false, 'unverified users never flash ads')
  await s.refreshMembership()
  assert.equal(s.shouldShowAds.value, true)
  f.setStatus(f.status(true))
  await s.refreshMembership()
  assert.equal(s.adFree.value, true)
  assert.equal(s.shouldShowAds.value, false)
  assert.equal(s.canPurchase.value, true)
  f.setStatus(f.status())
  Array.from(f.timers.values())[0]()
  assert.equal(s.shouldShowAds.value, false, 'expiry waits for server revalidation')
  await s.refreshMembership()
  assert.equal(s.shouldShowAds.value, true)
  f.setStatus({ ...f.status(), membership: { active: true, expiresAt: 900 } })
  await s.refreshMembership()
  assert.equal(s.adFree.value, false, 'server time wins over contradictory active flag')
  f.setHandler(async () => { throw Error('offline') })
  await s.refreshMembership()
  assert.equal(s.membershipReady.value, false)
  assert.equal(s.shouldShowAds.value, false)

  const stale = fixture()
  let finish
  stale.setHandler(() => new Promise(resolve => { finish = resolve }))
  const read = stale.api.refreshMembership()
  while (!finish) await new Promise(resolve => setImmediate(resolve))
  stale.currentUser.value = { accountId: 'b'.repeat(64) }
  finish(stale.status(true))
  await read
  assert.equal(stale.api.membershipReady.value, false, 'stale responses cannot transfer membership')
  assert.equal(stale.api.membership.value.expiresAt, null)

  const checkout = fixture()
  await checkout.api.refreshMembership()
  let releaseOldStatus
  checkout.setStatus(new Promise(resolve => { releaseOldStatus = resolve }))
  const lateRefresh = checkout.api.refreshMembership()
  while (checkout.calls.length < 2) await Promise.resolve()
  checkout.setHandler(event => {
    if (event.action === 'membershipOrder') {
      assert.equal(checkout.api.shouldShowAds.value, false, 'no ad flashes while confirming a payment')
      if (checkout.elapsed() >= 5000) checkout.setPaid(true)
    }
  })
  await checkout.api.purchaseMembership()
  const args = checkout.calls.find(c => c.action === 'membershipCreateOrder').args
  assert.deepEqual({ plan: args.plan, priceCents: args.priceCents, durationDays: args.durationDays, termsVersion: args.termsVersion },
    { plan: product.id, priceCents: 990, durationDays: 30, termsVersion: 1 })
  assert.ok(checkout.elapsed() >= 5000, 'recheck after the provider query throttle')
  assert.equal(checkout.api.adFree.value, true)
  assert.equal(checkout.api.shouldShowAds.value, false)
  assert.equal(checkout.storage.size, 0)
  assert.match(checkout.api.purchaseNotice.value, /免页内广告/)
  releaseOldStatus(checkout.status(false))
  await lateRefresh
  assert.equal(checkout.api.adFree.value, true, 'a pre-payment status cannot override the paid order')
  assert.equal(checkout.api.shouldShowAds.value, false)

  const pending = fixture()
  await pending.api.refreshMembership()
  await pending.api.purchaseMembership()
  assert.equal(pending.api.adFree.value, false, 'payment success callback alone grants no membership')
  assert.match(pending.api.purchaseNotice.value, /仍在确认/)
  assert.equal(pending.storage.size, 1, 'pending recovery survives a page or process restart')
  pending.setPaid(true)
  pending.setHandler(e => e.action === 'membershipOrder' ?
    { ...pending.status(true), order: { ...pending.order(), id: 'another-order' } } : undefined)
  await assert.rejects(pending.api.recoverMembershipPurchase(), /订单响应无效/)
  assert.equal(pending.api.adFree.value, false)
  assert.equal(pending.storage.size, 1)
  pending.setHandler(null)
  await pending.api.recoverMembershipPurchase()
  assert.equal(pending.api.adFree.value, true)
  assert.equal(pending.storage.size, 0)
  assert.match(pending.api.purchaseNotice.value, /已开通/)
  await pending.api.recoverMembershipPurchase()
  assert.equal(pending.api.purchaseNotice.value, '', 'refresh drops notices for previously resolved orders')

  const delayed = fixture()
  await delayed.api.refreshMembership()
  await delayed.api.purchaseMembership()
  assert.equal(delayed.api.adFree.value, false)
  assert.equal(delayed.api.shouldShowAds.value, false, 'a submitted payment has a bounded ad-free confirmation window')
  delayed.setPaid(true)
  await Array.from(delayed.timers.values())[0]()
  assert.equal(delayed.api.adFree.value, true, 'late fulfillment updates all pages without reopening checkout')
  assert.match(delayed.api.purchaseNotice.value, /已开通/)
  assert.equal(delayed.storage.size, 0)
  assert.equal(delayed.timers.size, 1, 'only the expiry timer remains')

  const stillPending = fixture()
  await stillPending.api.refreshMembership()
  await stillPending.api.purchaseMembership()
  for (let i = 0; i < 3; i++) {
    const [id, fn] = Array.from(stillPending.timers)[0]
    stillPending.timers.delete(id)
    await fn()
  }
  assert.equal(stillPending.timers.size, 0)
  assert.equal(stillPending.api.shouldShowAds.value, true, 'an unresolved order cannot suppress ads indefinitely')
  assert.equal(stillPending.storage.size, 1)
  stillPending.setPaid(true)
  await stillPending.api.checkMembershipOrder('order1')
  assert.match(stillPending.api.purchaseNotice.value, /已开通/, 'manual confirmation replaces the pending notice')
  assert.equal(stillPending.api.shouldShowAds.value, false)

  const abandoned = fixture()
  await abandoned.api.refreshMembership()
  await abandoned.api.purchaseMembership()
  abandoned.currentUser.value = null
  assert.equal(abandoned.timers.size, 0, 'sign-out stops delayed checks for the previous account')

  const unavailableStorage = fixture()
  unavailableStorage.setPaid(true)
  unavailableStorage.uni.removeStorageSync = () => { throw Error('storage unavailable') }
  await unavailableStorage.api.refreshMembership()
  await unavailableStorage.api.purchaseMembership()
  assert.equal(unavailableStorage.api.adFree.value, true)
  assert.equal(unavailableStorage.storage.size, 1)
  await unavailableStorage.api.purchaseMembership()
  assert.equal(unavailableStorage.payCalls(), 1, 'cleanup failure must not cause another charge')

  const historyOffline = fixture()
  historyOffline.setPaid(true)
  historyOffline.setHandler(event => { if (event.action === 'membershipOrders') throw Error('offline') })
  await historyOffline.api.refreshMembership()
  await historyOffline.api.purchaseMembership()
  assert.equal(historyOffline.api.adFree.value, true)
  assert.match(historyOffline.api.purchaseNotice.value, /已开通.*购买记录暂时无法刷新/)

  const cancelled = fixture()
  cancelled.cancelPayment()
  await cancelled.api.refreshMembership()
  await cancelled.api.purchaseMembership()
  assert.equal(cancelled.api.adFree.value, false)
  assert.match(cancelled.api.purchaseNotice.value, /取消支付/)
  assert.equal(cancelled.storage.size, 0, 'an explicitly cancelled attempt allows a fresh order next time')

  const duplicate = fixture()
  await duplicate.api.refreshMembership()
  const first = duplicate.api.purchaseMembership(), second = duplicate.api.purchaseMembership()
  await Promise.all([first, second])
  assert.equal(duplicate.loginCalls(), 1)
  assert.equal(duplicate.payCalls(), 1)

  const switching = fixture()
  await switching.api.refreshMembership()
  let finishCreate
  switching.setHandler(event => event.action === 'membershipCreateOrder' ? new Promise(resolve => { finishCreate = resolve }) : switching.status())
  const purchase = switching.api.purchaseMembership()
  while (!finishCreate) await Promise.resolve()
  switching.currentUser.value = { accountId: 'c'.repeat(64) }
  finishCreate({ ok: true, orderId: 'order1', payData: { signData: 'signed' } })
  await assert.rejects(purchase, /账号已变化/)
  assert.equal(switching.payCalls(), 0, 'account switching before pay cannot charge the previous account')
  assert.equal(switching.api.membershipOrders.value.length, 0)
  console.log('PASS membership client: server-verified entitlement, expiry, offline ad gate, account races, pending recovery, cancellation and duplicate clicks')
})().catch(error => { console.error(error); process.exitCode = 1 })
