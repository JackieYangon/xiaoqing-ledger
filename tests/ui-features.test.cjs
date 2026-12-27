const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const { parse, compileScript } = require('vue/compiler-sfc')
const vue = require('vue')

// Execute the real page setup and reactive state without a device or a cloud account.
class TestDate extends Date {
  constructor(...args) {
    if (args.length) super(...args)
    else super(2026, 9, 28, 12)
  }
  static now() { return new Date(2026, 9, 28, 12).getTime() }
}
const plain = (value) => JSON.parse(JSON.stringify(value))
const coreModules = new Map()
function loadCore(name) {
  if (coreModules.has(name)) return coreModules.get(name)
  const exports = {}
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(`src/core/${name}.ts`, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, {
    exports, require: (request) => loadCore(request.replace('./', '')),
    Date: TestDate, Error, Math, JSON, Set, Map, console,
  })
  coreModules.set(name, exports)
  return exports
}
const core = loadCore('ledger')
const entry = (id, date, cents, extra = {}) => ({
  id, date, cents, kind: 'expense', category: '餐饮', note: '', version: 1,
  updatedAt: `${date}T12:00:00Z`, ...extra,
})
function fixture() {
  const state = core.emptyState()
  state.entries = [
    entry('old', '2026-09-30', 500, { category: '旧分类' }),
    entry('first', '2026-10-01', 2000, { note: '早餐' }),
    entry('today', '2026-10-28', 1500, { note: '午餐' }),
    entry('future', '2026-10-29', 50000),
  ]
  state.budgets['2026-09'] = { total: 30000, categories: { 餐饮: 10000, 旧分类: 5000 } }
  state.budgets['2026-10'] = { total: 10000, categories: { 交通: 5000 } }
  return state
}
function environment(initial = fixture()) {
  let raw = JSON.stringify(initial)
  const flags = { failWrite: false, refreshOk: true }
  const calls = { writes: [], errors: [], modals: [], toasts: [], copies: [], routes: [] }
  const repo = core.createRepository({
    read: () => raw,
    write: (value) => {
      if (flags.failWrite) throw new Error('测试存储失败')
      raw = value
    },
  })
  const state = vue.ref(repo.read())
  const service = {
    state,
    entries: vue.computed(() => state.value.entries),
    currentBookId: vue.ref(''), currentBookName: vue.ref('个人账本'),
    canManageBook: vue.ref(true), syncBusy: vue.ref(false), loadError: vue.ref(''),
    recordFilter: vue.ref(null),
    async refresh() {
      if (flags.refreshOk) state.value = repo.read()
      return flags.refreshOk
    },
    repository: {
      async setBudget(month, budget, expectedBudget) {
        calls.writes.push({ month, budget: plain(budget), expectedBudget: plain(expectedBudget) })
        repo.setBudget(month, budget)
        state.value = repo.read()
      },
    },
    toastError: (error) => calls.errors.push(error.message),
    copyText: (text) => calls.copies.push(text),
    openEntry() {},
  }
  const uni = {
    showModal: (options) => calls.modals.push(options),
    showToast: (options) => calls.toasts.push(options),
    switchTab: (options) => calls.routes.push(options.url),
  }
  return {
    service, calls, flags, uni, raw: () => raw,
    remoteBudget(month, budget) {
      repo.setBudget(month, budget)
      state.value = repo.read()
    },
  }
}
function setupPage(filename, env, props = {}, globals = {}) {
  const hooks = { load: [], show: [] }
  const { descriptor, errors } = parse(fs.readFileSync(filename, 'utf8'), { filename })
  assert.equal(errors.length, 0, `${filename} parses`)
  const script = compileScript(descriptor, { id: filename })
  const exports = {}
  const resolve = (request) => {
    if (env.modules?.[request]) return env.modules[request]
    if (request === 'vue') return vue
    if (request === '@dcloudio/uni-app') return {
      onLoad: (hook) => hooks.load.push(hook), onShow: (hook) => hooks.show.push(hook),
    }
    if (request === '@/services/auth') return {
      useProtectedPage: () => ({ authenticated: vue.ref(true) }),
      browseReady: vue.ref(true), authenticated: vue.ref(true), guestMode: vue.ref(false),
      ensureSession: async () => true,
    }
    if (request === '@/services/navigation') return { useNavigationIcons() {} }
    if (request === '@/services/ledger') return env.service
    if (['@/components/BillList.vue', '@/components/GuestNotice.vue', '@/components/SessionNotice.vue', '@/components/MonthlyCashflowChart.vue', '@/components/LedgerAd.vue', '@/components/MembershipCard.vue'].includes(request)) return {}
    if (request === '@/core/ledger' || request.endsWith('/core/ledger.ts')) return core
    if (request === '@/core/insights' || request.endsWith('/core/insights.ts')) return loadCore('insights')
    throw new Error(`Unexpected import in ${filename}: ${request}`)
  }
  vm.runInNewContext(ts.transpileModule(script.content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, {
    exports, require: resolve, uni: env.uni, Date: TestDate, Error, Math, JSON, Set, Map,
    console, ...globals,
  }, { filename })
  const emitted = []
  const scope = vue.effectScope()
  const page = scope.run(() => exports.default.setup(props, {
    expose() {}, emit: (...args) => emitted.push(args),
  }))
  return { page, hooks, emitted, stop: () => scope.stop() }
}
const settle = async () => { await vue.nextTick(); await Promise.resolve(); await vue.nextTick() }

async function checkVipPage() {
  const env = environment(), actions = []
  const authenticated = vue.ref(false), available = vue.ref(false)
  const canPurchase = vue.computed(() => authenticated.value && available.value)
  const loadConfig = (name) => {
    const exports = {}
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(`src/config/${name}.ts`, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText, { exports })
    return exports
  }
  env.modules = {
    '@/config/features': loadConfig('features'),
    '@/config/membership': loadConfig('membership'),
    '@/services/cloud-transport': { cloudEnabled: true },
    '@/services/auth': {
      authenticated, ensureSession: async () => authenticated.value,
      login: async () => { actions.push('login'); authenticated.value = true; return true },
    },
    '@/services/membership': {
      canPurchase, purchaseBusy: vue.ref(false),
      refreshMembership: async () => actions.push('status'),
      recoverMembershipPurchase: async () => actions.push('recover'),
      loadMembershipOrders: async () => actions.push('orders'),
      purchaseMembership: async () => actions.push('buy'),
    },
  }
  assert.equal(env.modules['@/config/features'].MEMBERSHIP_ENABLED, true)
  assert.equal(env.modules['@/config/membership'].VIP_PRICE, '9.90')
  for (const name of ['home', 'about']) {
    const source = fs.readFileSync(`src/pages/${name}/index.vue`, 'utf8')
    assert.match(source.replace(/<!--[\s\S]*?-->/g, ''), /<MembershipCard\s*\/>/)
  }
  const file = 'src/pages/membership/index.vue'
  const template = parse(fs.readFileSync(file, 'utf8')).descriptor.template.content
  assert.match(template, /仅免小程序页内广告[\s\S]*微信启动封面广告仍可能展示[\s\S]*@tap="buy"/)
  const mounted = setupPage(file, env)
  await mounted.hooks.show[0]()
  await mounted.page.buy()
  assert.deepEqual(actions, [], 'browsing as a guest never logs in or pays')
  await mounted.page.signIn()
  assert.deepEqual(actions, ['login', 'status', 'recover', 'orders'], 'sign-in only loads the account')
  await mounted.page.buy()
  assert.ok(!actions.includes('buy'), 'unavailable payment cannot be started')
  available.value = true
  await Promise.all([mounted.page.buy(), mounted.page.buy()])
  assert.equal(actions.filter(a => a === 'buy').length, 1, 'one explicit purchase on repeated taps')
  mounted.stop()
}

function checkHomeBudget() {
  const initial = fixture()
  initial.entries = [
    entry('previous', '2026-09-30', 500),
    entry('salary', '2026-10-01', 500000, { kind: 'income', category: '工资' }),
    entry('spent', '2026-10-28', 100000),
  ]
  initial.budgets['2026-10'].total = 100000
  const env = environment(initial)
  const mounted = setupPage('src/pages/home/index.vue', env)
  const { page } = mounted
  const state = env.service.state.value
  assert.equal(page.budgetBalance.value, '剩余 ¥ 0.00')
  assert.equal(page.budgetNote.value, '总预算 ¥ 1000.00 · 已用 100%')
  state.entries.push(entry('extra', '2026-10-28', 1))
  assert.equal(page.budgetBalance.value, '剩余 ¥ -0.01')
  assert.equal(page.budgetNote.value, '总预算 ¥ 1000.00 · 已用 100.001%')
  state.entries.push(entry('more', '2026-10-28', 24999))
  assert.equal(page.budgetBalance.value, '剩余 ¥ -250.00')
  assert.equal(page.budgetNote.value, '总预算 ¥ 1000.00 · 已用 125%')
  assert.equal(page.progress.value.fillPercent, 100)
  state.hideAmounts = true
  assert.equal(page.budgetBalance.value, '剩余 ¥ ••••')
  assert.equal(page.budgetNote.value, '¥ ••••')
  state.hideAmounts = false
  state.budgets['2026-10'].total = 0
  assert.equal(page.budgetBalance.value, '设置预算 ›')
  assert.equal(page.budgetNote.value, '')
  mounted.stop()
}

async function checkMiniBudget() {
  const env = environment()
  const mounted = setupPage('src/pages/budget/index.vue', env)
  const page = mounted.page
  await page.load()
  const before = env.raw()
  assert.equal(page.totalInput.value, '100.00')

  page.reusePrevious()
  assert.equal(env.calls.modals.length, 1)
  env.calls.modals.pop().success({ confirm: false })
  assert.equal(page.totalInput.value, '100.00', 'cancel preserves the current draft')
  assert.equal(env.raw(), before)

  page.reusePrevious()
  env.calls.modals.pop().success({ confirm: true })
  assert.equal(page.totalInput.value, '300.00')
  assert.equal(page.limits.value.旧分类, '50.00')
  assert.ok(page.categories.value.includes('旧分类'), 'copied historical limits stay editable')
  assert.equal(env.calls.writes.length, 0, 'copying is never an implicit save')
  assert.equal(env.raw(), before)
  page.limits.value.旧分类 = '51.00'
  assert.equal(env.service.state.value.budgets['2026-09'].categories.旧分类, 5000)

  env.flags.failWrite = true
  await page.save()
  assert.equal(env.raw(), before, 'failed persistence preserves every original budget')
  assert.equal(page.totalInput.value, '300.00', 'failed persistence retains the editable draft')
  assert.match(env.calls.errors.at(-1), /存储失败/)
  assert.equal(page.busy.value, false)
  env.flags.failWrite = false
  await page.save()
  assert.equal(env.service.state.value.budgets['2026-10'].total, 30000)
  assert.equal(env.service.state.value.budgets['2026-10'].categories.旧分类, 5100)
  assert.equal(env.service.state.value.budgets['2026-09'].categories.旧分类, 5000)
  assert.deepEqual(env.calls.writes.at(-1).expectedBudget, { total: 10000, categories: { 交通: 5000 } },
    'a save passes the loaded budget baseline into the service')

  // A foreground refresh can reveal another device's saved budget while a local draft is open.
  page.totalInput.value = '400.00'
  const beforeConflict = env.calls.writes.length
  env.remoteBudget('2026-10', { total: 70000, categories: { 餐饮: 25000 } })
  assert.equal(page.changedElsewhere.value, true)
  await page.save()
  assert.equal(env.calls.writes.length, beforeConflict, 'stale drafts cannot overwrite a refreshed budget')
  assert.equal(env.service.state.value.budgets['2026-10'].total, 70000)
  assert.equal(page.totalInput.value, '400.00', 'conflicting refresh preserves the draft for review')
  assert.match(env.calls.errors.at(-1), /其他设备或页面更新/)
  await page.load()
  assert.equal(page.changedElsewhere.value, false)
  assert.equal(page.totalInput.value, '700.00', 'explicit reload adopts the latest budget')

  const writeCount = env.calls.writes.length
  env.service.canManageBook.value = false
  page.totalInput.value = '999.00'
  page.reusePrevious()
  page.fillCategoryTotal()
  await page.save()
  assert.equal(page.totalInput.value, '999.00')
  assert.equal(env.calls.modals.length, 0)
  assert.equal(env.calls.writes.length, writeCount, 'a group member cannot write by invoking the handler')
  env.service.canManageBook.value = true
  env.flags.refreshOk = false
  await page.load()
  await page.save()
  assert.equal(page.ready.value, false)
  assert.equal(env.calls.writes.length, writeCount, 'a failed load cannot save a stale draft')
  mounted.stop()
}

async function checkMiniRecordsAndStats() {
  const env = environment()
  const records = setupPage('src/pages/records/index.vue', env)
  const page = records.page
  assert.ok(page.categoryList.value.includes('旧分类'))
  page.changeRange({ detail: { value: '1' } })
  page.startDate.value = '2026-10-28'
  page.endDate.value = '2026-10-01'
  assert.match(page.result.value.error, /开始日期/)
  assert.equal(page.filtered.value.length, 0)
  page.exportFiltered()
  assert.equal(env.calls.copies.length, 0, 'invalid filters cannot export a misleading result')

  page.startDate.value = '2026-10-01'
  page.endDate.value = '2026-10-28'
  page.minAmount.value = '15'
  page.maxAmount.value = '20'
  page.sort.value = 'amount-desc'
  assert.deepEqual(plain(page.filtered.value.map((e) => e.id)), ['first', 'today'])
  assert.equal(page.amountSorted.value, true)
  assert.equal(page.total.value.expense, 3500)
  page.exportFiltered()
  assert.ok(env.calls.copies[0].includes('2026-10-01'))
  assert.ok(!env.calls.copies[0].includes('2026-10-29'))
  page.sort.value = 'date-asc'
  assert.deepEqual(plain(page.groups.value.map((group) => group.date)), ['2026-10-01', '2026-10-28'])

  // 预算图点击进入对应月份的支出明细，并清除旧筛选。
  const stats = setupPage('src/pages/stats/index.vue', env)
  assert.equal(stats.page.report.value.current.expense, 3500, 'current insights exclude future bills')
  const beforeBudgetView = env.raw()
  assert.equal(stats.page.budgetMonths.value[0].rows[0].spent, 3500)
  assert.equal(stats.page.budgetMonths.value[0].rows[0].remaining, 6500)
  assert.equal(stats.page.activeBudget.value.row.name, '总预算')
  stats.page.selectBudget({ detail: { value: 1 } })
  assert.equal(stats.page.activeBudget.value.row.category, '交通')
  assert.equal(stats.page.activeBudget.value.row.limit, 5000)
  assert.equal(stats.page.activeBudget.value.row.spent, 0)
  assert.equal(stats.page.cashflowMonths.value.length, 10)
  assert.equal(stats.page.cashflowMonths.value[9].expense, 3500)
  stats.page.selectBudget({ detail: { value: 0 } })
  page.query.value = '不匹配'
  page.kind.value = 'income'
  page.minAmount.value = '999'
  page.sort.value = 'amount-asc'
  page.view.value = 'calendar'
  page.day.value = '2026-10-29'
  stats.page.kind.value = 'income'
  const october = stats.page.budgetMonths.value[0]
  stats.page.drillBudget(october, october.rows[0])
  assert.equal(env.calls.routes.at(-1), '/pages/records/index')
  records.hooks.show[0]()
  await settle()
  assert.equal(env.service.recordFilter.value, null)
  assert.equal(page.startDate.value, '2026-10-01')
  assert.equal(page.endDate.value, '2026-10-28')
  assert.equal(page.kind.value, 'expense', '切换收入趋势不改变预算的支出口径')
  assert.equal(page.category.value, '', '总预算明细包含所有支出分类')
  assert.equal(page.query.value, '')
  assert.equal(page.minAmount.value, '')
  assert.equal(page.maxAmount.value, '')
  assert.equal(page.sort.value, 'date-desc')
  assert.equal(page.view.value, 'list')
  assert.equal(page.day.value, '')
  assert.deepEqual(plain(page.filtered.value.map((e) => e.id)), ['today', 'first'])

  stats.page.changePeriod('year')
  assert.deepEqual(plain(stats.page.budgetMonths.value.map((group) => group.month)), ['2026-09', '2026-10'])
  const september = stats.page.budgetMonths.value[0]
  stats.page.drillBudget(september, september.rows.find((row) => row.category === '旧分类'))
  records.hooks.show[0]()
  await settle()
  assert.equal(page.startDate.value, '2026-09-01')
  assert.equal(page.endDate.value, '2026-09-30')
  assert.deepEqual(plain(page.filtered.value.map((e) => e.id)), ['old'])
  assert.equal(env.raw(), beforeBudgetView, '切换和点击预算图不修改已存账本')

  env.remoteBudget('2026-11', { total: 9000, categories: { 餐饮: 4000 } })
  const november = stats.page.budgetMonths.value.find((group) => group.month === '2026-11')
  assert.equal(november.phase, 'future')
  assert.equal(november.rows[0].spent, 0)
  const routeCount = env.calls.routes.length
  stats.page.drillBudget(november, november.rows[0])
  assert.equal(env.calls.routes.length, routeCount, '未开始月份不打开与零使用额不一致的未来账单')
  stats.page.changePeriod('month')
  stats.page.changeMonth({ detail: { value: '2026-08' } })
  assert.equal(stats.page.budgetMonths.value.length, 0, '未设置预算显示空状态')
  assert.equal(stats.page.activeBudget.value, undefined)

  page.changeView('calendar')
  assert.equal(page.rangeMode.value, 'month')
  assert.equal(page.day.value, '')
  page.minAmount.value = '100'
  page.query.value = '旧内容'
  env.service.currentBookId.value = 'group-next'
  await settle()
  assert.equal(page.rangeMode.value, 'month')
  assert.equal(page.kind.value, 'all')
  assert.equal(page.category.value, '')
  assert.equal(page.query.value, '')
  assert.equal(page.minAmount.value, '')
  assert.equal(page.view.value, 'list')
  assert.equal(page.sort.value, 'date-desc')
  records.stop()
  stats.stop()
}

async function checkDesktopBudget() {
  const env = environment()
  const props = vue.reactive({
    state: fixture(), bookName: '个人账本', month: '2026-10', busy: false, canManage: true,
  })
  let confirmed = false
  const mounted = setupPage('desktop/ui/components/BudgetPanel.vue', env, props, {
    window: { confirm: () => confirmed },
  })
  const page = mounted.page
  const before = JSON.stringify(props.state)
  page.totalInput.value = '123.00'
  page.copyPrevious()
  assert.equal(page.totalInput.value, '123.00', 'desktop copy cancellation preserves unsaved edits')
  confirmed = true
  page.copyPrevious()
  assert.equal(page.totalInput.value, '300.00')
  assert.equal(page.limits.value.旧分类, '50.00')
  assert.equal(JSON.stringify(props.state), before)
  assert.equal(mounted.emitted.length, 0)
  page.save()
  assert.deepEqual(plain(mounted.emitted[0]), ['save', {
    month: '2026-10', budget: { total: 30000, categories: { 餐饮: 10000, 旧分类: 5000 } },
    expectedBudget: { total: 10000, categories: { 交通: 5000 } },
  }])
  assert.equal(JSON.stringify(props.state), before, 'the panel waits for parent persistence')

  // Only the matching persistence result settles the pending draft.
  const confirmedState = plain(props.state)
  confirmedState.budgets['2026-10'] = plain(mounted.emitted[0][1].budget)
  props.state = confirmedState
  await settle()
  assert.equal(page.dirty.value, false)
  assert.equal(page.changedElsewhere.value, false)
  page.totalInput.value = '400.00'
  const unrelatedRefresh = plain(props.state)
  unrelatedRefresh.entries.push(entry('added', '2026-10-28', 100))
  props.state = unrelatedRefresh
  await settle()
  assert.equal(page.totalInput.value, '400.00', 'an unrelated bill refresh preserves budget edits')
  assert.equal(page.dirty.value, true)
  assert.equal(page.changedElsewhere.value, false)

  const changedBudget = plain(props.state)
  changedBudget.budgets['2026-10'] = { total: 70000, categories: { 餐饮: 25000 } }
  props.state = changedBudget
  await settle()
  assert.equal(page.totalInput.value, '400.00', 'remote budget changes preserve the unsaved draft')
  assert.equal(page.changedElsewhere.value, true)
  page.save()
  assert.equal(mounted.emitted.length, 1, 'a conflicted desktop draft cannot emit a save')
  assert.match(page.error.value, /其他设备或页面更新/)
  props.busy = true
  page.reloadDraft()
  assert.equal(page.totalInput.value, '400.00', 'reloading waits until pending work completes')
  props.busy = false
  page.reloadDraft()
  assert.equal(page.totalInput.value, '700.00')
  assert.equal(page.changedElsewhere.value, false)
  assert.equal(page.dirty.value, false)
  page.totalInput.value = '750.00'
  page.save()
  assert.deepEqual(plain(mounted.emitted[1][1].expectedBudget), {
    total: 70000, categories: { 餐饮: 25000 },
  }, 'a confirmed reload supplies the latest baseline for the next save')

  props.busy = true
  page.totalInput.value = '200.00'
  page.copyPrevious()
  page.save()
  assert.equal(page.totalInput.value, '200.00')
  assert.equal(mounted.emitted.length, 2, 'busy state blocks duplicate saves')
  props.busy = false
  props.canManage = false
  page.copyPrevious()
  page.save()
  assert.equal(mounted.emitted.length, 2)
  props.canManage = true
  page.totalInput.value = '1.001'
  page.save()
  assert.ok(page.error.value)
  assert.equal(mounted.emitted.length, 2, 'invalid input is never emitted')
  props.month = '2026-09'
  await settle()
  assert.equal(page.totalInput.value, '300.00')
  assert.equal(page.dirty.value, false, 'month changes display the selected month budget')
  mounted.stop()
}

;(async () => {
  const chartProps = vue.reactive({ months: loadCore('insights').monthlyCashflow([
    entry('jan', '2026-01-01', 1000, { kind: 'income' }),
    entry('march', '2026-03-01', 3000),
    entry('april', '2026-04-01', 2000, { kind: 'income' }),
  ], '2026', '2026-04-10') })
  const chart = setupPage('src/components/MonthlyCashflowChart.vue', environment(), chartProps)
  assert.equal(chart.page.lines.value.length, 2, '两条线只连接相邻有数据月份，不跨过二月空档')
  assert.equal(chart.page.points.value[1].hasData, false)
  assert.ok(chart.page.points.value[2].balanceY > chart.page.zero.value, '负结余位于零轴下方')
  chart.page.selectedMonth.value = '2026-01'
  chartProps.months = []
  await settle()
  assert.equal(chart.page.selected.value, undefined)
  assert.equal(chart.page.lines.value.length, 0)
  chart.stop()
  await checkVipPage()
  checkHomeBudget()
  await checkMiniBudget()
  await checkMiniRecordsAndStats()
  await checkDesktopBudget()
  console.log('PASS UI features: real page setup, budget drafts/cancellation/failed storage/permissions/conflicts, range and amount filtering, CSV, stats drill-through, book reset, desktop budget events')
})().catch((error) => { console.error(error); process.exitCode = 1 })
