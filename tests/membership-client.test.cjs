const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const vue = require('vue')
function fixture(enabled = true, hasConfiguredAds = true) {
  const listeners = { reset: [], ready: [], foreground: [] }, storage = new Map(), calls = []
  const currentUser = vue.ref({ accountId: 'a'.repeat(64) }), authenticated = vue.ref(true)
  let paid = false, statusReply, handler, payOutcome = 'success', loginCalls = 0, payCalls = 0
  const timers = new Map()
  let timerId = 0
  const status = (active = false) => ({ ok: true, accountId: currentUser.value?.accountId,
    membership: { active, expiresAt: active ? 100000 : null }, serverTime: 1000,
    paymentAvailable: true, iosPaymentAvailable: true })
  const order = () => ({ id: 'order1', status: paid ? 'paid' : 'pending', priceCents: 990, durationDays: 30, createdAt: 1000 })
  const auth = {
    currentUser, authenticated, ensureSession: async () => authenticated.value,
    onSessionReset: fn => listeners.reset.push(fn), onSessionReady: fn => listeners.ready.push(fn),
    onForegroundCheck: fn => listeners.foreground.push(fn),
    authenticatedCall: async event => {
      calls.push(event)
      // Match the cloud handler identity requirement for every membership action.
      if (event.accountId !== currentUser.value?.accountId) return { ok: false, code: 'AUTH', message: 'identity mismatch' }
      if (handler) return handler(event)
      if (event.action === 'membershipStatus') return statusReply || status()
      if (event.action === 'membershipCreateOrder') return { ok: true, orderId: 'order1', payData: { signData: 'signed' } }
      if (event.action === 'membershipOrder') return { ...status(paid), order: order() }
      if (event.action === 'membershipOrders') return { ok: true, orders: [order()], nextBefore: null }
      throw Error('Unexpected action')
    },
  }
  const uni = {
    getSystemInfoSync: () => ({ platform: 'android' }),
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
      if (name === '@/config/features') return { MEMBERSHIP_ENABLED: enabled } // Exercise retained payment implementation.
      if (name === '@/config/ads') return { hasConfiguredAds }
      throw Error(name)
    }, uni, wx, console, Date, Math, JSON, Map, Error, Promise,
    setTimeout: (fn, ms) => { const id = ++timerId; if (ms === 1500) Promise.resolve().then(fn); else timers.set(id, fn); return id },
    clearTimeout: id => timers.delete(id),
  })
  return { api: exports, calls, storage, currentUser, authenticated, listeners, timers,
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
  const f = fixture(), s = f.api
  assert.equal(s.shouldShowAds.value, false, 'unverified users never flash ads')
  await s.refreshMembership()
  assert.equal(s.shouldShowAds.value, true)
  f.setStatus(f.status(true))
  await s.refreshMembership()
  assert.equal(s.adFree.value, true)
  assert.equal(s.shouldShowAds.value, false)
  assert.equal(s.canPurchase.value, true)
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

  const pending = fixture()
  await pending.api.refreshMembership()
  await pending.api.purchaseMembership()
  assert.equal(pending.api.adFree.value, false, 'payment success callback alone grants no membership')
  assert.match(pending.api.purchaseNotice.value, /仍在确认/)
  assert.equal(pending.storage.size, 1, 'pending recovery survives a page or process restart')
  pending.setPaid(true)
  await pending.api.recoverMembershipPurchase()
  assert.equal(pending.api.adFree.value, true)
  assert.equal(pending.storage.size, 0)
  assert.match(pending.api.purchaseNotice.value, /已开通/)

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
