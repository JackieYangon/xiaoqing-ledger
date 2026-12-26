const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const vue = require('vue')
const { parse, compileScript } = require('vue/compiler-sfc')

function evaluate(source, modules, globals) {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, {
    exports, require(name) {
      assert.ok(modules[name], name)
      return modules[name]
    },
    ...globals,
  })
  return exports
}

function clock() {
  const tasks = new Map()
  let next = 0
  return {
    setTimeout(fn, delay) { tasks.set(++next, { fn, delay }); return next },
    clearTimeout(id) { tasks.delete(id) },
    run(delay) {
      const task = [...tasks].find(([, item]) => item.delay === delay)
      assert.ok(task, 'expected timer ' + delay)
      tasks.delete(task[0])
      task[1].fn()
    },
    count: () => tasks.size,
  }
}

const splashSource = fs.readFileSync('src/services/splash-ad.ts', 'utf8')
function splash(version = '3.7.8', enabled = true) {
  const timers = clock(), requests = []
  const wx = {
    getAppBaseInfo: () => ({ SDKVersion: version }),
    getShowSplashAdStatus: options => requests.push(options),
  }
  const api = evaluate(splashSource, {
    vue, '@/config/ads': { AD_SPLASH_ENABLED: enabled },
  }, { wx, ...timers })
  return { ...api, wx, timers, requests }
}

for (const f of [splash('3.7.7'), splash('3.8.0', false), splash('invalid')]) {
  f.checkSplashAd()
  assert.equal(f.requests.length, 0)
  assert.equal(f.splashPending.value, false)
}
const unsupported = splash()
delete unsupported.wx.getShowSplashAdStatus
unsupported.checkSplashAd()
assert.equal(unsupported.timers.count(), 0)
for (const outcome of ['success', 'fail', 'error', 'timeout', 'hide']) {
  const f = splash()
  f.checkSplashAd()
  assert.equal(f.splashPending.value, true)
  f.requests[0].success({ status: 'unknown' })
  f.timers.run(500)
  f.requests[1].success({ status: 'pending' })
  f.timers.run(500)
  assert.equal(f.splashPending.value, true)
  if (outcome === 'timeout') f.timers.run(5000)
  else if (outcome === 'hide') f.stopSplashCheck()
  else if (outcome === 'error') f.requests[2].fail()
  else f.requests[2].success({ status: outcome })
  assert.equal(f.splashPending.value, false)
  f.requests[2].success({ status: 'pending' })
  assert.equal(f.timers.count(), 0, 'a late response cannot restart the check')
}

const filename = 'src/components/LedgerAd.vue'
const { descriptor } = parse(fs.readFileSync(filename, 'utf8'), { filename })
const template = descriptor.template.content
assert.equal(template.match(/<ad-custom\b/g)?.length, 1)
assert.match(template, /<ad-custom\s+:unit-id="slot\.unitId"/)
assert.doesNotMatch(template, /<ad(?:\s|>)|ad-intervals|ad-type=/)
const script = compileScript(descriptor, { id: filename })
const timers = clock(), hooks = {}
const membership = { shouldShowAds: vue.ref(false) }
const cover = { splashPending: vue.ref(false) }
const config = {
  hasConfiguredAds: true,
  AD_PLACEMENTS: {
    homePersonal: { unitId: 'adunit-testHome', type: 'custom' },
    aboutGroup: { unitId: 'adunit-testAbout', type: 'custom' },
    aboutPersonal: { unitId: '', type: 'custom' },
  },
}
const component = evaluate(script.content, {
  vue,
  '@dcloudio/uni-app': { onPageHide: fn => { hooks.hide = fn }, onPageShow: fn => { hooks.show = fn } },
  '@/config/ads': config, '@/services/membership': membership, '@/services/splash-ad': cover,
}, timers).default
const props = vue.reactive({ placement: 'homePersonal' })
const scope = vue.effectScope()
const ad = scope.run(() => component.setup(props, { expose() {} }))
;(async () => {
  assert.equal(ad.slot.value, null)
  cover.splashPending.value = true
  membership.shouldShowAds.value = true
  await vue.nextTick()
  assert.equal(ad.slot.value, null, 'defer page ads during the cover')
  cover.splashPending.value = false
  await vue.nextTick()
  timers.run(350)
  assert.ok(ad.settled.value)
  assert.equal(ad.slot.value.unitId, 'adunit-testHome')
  ad.loaded.value = true
  props.placement = 'aboutGroup'
  await vue.nextTick()
  assert.equal(ad.loaded.value, false)
  assert.equal(ad.settled.value, false)
  props.placement = 'aboutPersonal'
  await vue.nextTick()
  assert.equal(ad.slot.value, null)
  assert.equal(timers.count(), 0, 'an empty placement cancels the previous load')
  props.placement = 'aboutGroup'
  await vue.nextTick()
  timers.run(350)
  assert.ok(ad.settled.value)
  assert.equal(ad.slot.value.unitId, 'adunit-testAbout')
  hooks.hide()
  await vue.nextTick()
  assert.equal(ad.slot.value, null)
  hooks.show()
  await vue.nextTick()
  timers.run(350)
  ad.closed.value = true
  await vue.nextTick()
  props.placement = 'homePersonal'
  await vue.nextTick()
  assert.equal(ad.slot.value, null, 'closing an ad prevents immediate replacement')
  scope.stop()
  assert.equal(timers.count(), 0)
  console.log('PASS 封面状态兼容、等待和超时，页内广告互斥、切换、隐藏和关闭')
})().catch(error => { console.error(error); process.exitCode = 1 })
