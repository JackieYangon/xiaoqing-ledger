const assert = require('node:assert/strict')
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript')
const { latestAnnouncement } = require('../cloudfunctions/ledger/announcements')
const out = {}
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/core/announcements.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { exports: out })
const tick = () => new Promise(resolve => setImmediate(resolve))
const item = (id = 'notice1') => ({ id, title: '公告', content: '新的公告内容', publishedAt: 1000 })
function fixture(storage = new Set()) {
  let value = item(), shown = [], fetches = 0, failWrite = false, storageErrors = 0, fetcher
  const c = out.createAnnouncementController({
    fetch: async () => { fetches++; return fetcher ? fetcher() : value },
    acknowledged: id => storage.has(id),
    acknowledge: id => { if (failWrite) throw Error('disk'); storage.add(id) },
    show: a => new Promise(resolve => shown.push({ a, resolve })),
    storageError: () => { storageErrors++ },
  })
  return { c, storage, shown, set: v => { value = v }, fetchWith: fn => { fetcher = fn },
    failWrite: () => { failWrite = true }, errors: () => storageErrors, fetches: () => fetches }
}
;(async () => {
  const f = fixture()
  f.c.show(); await tick(); assert.equal(f.fetches(), 0, 'wait for page readiness')
  f.c.ready(); f.c.ready(); f.c.show(); await tick()
  assert.equal(f.shown.length, 1, 'one modal despite duplicate lifecycle calls')
  assert.equal(f.storage.size, 0, 'display is not acknowledgement')
  f.shown[0].resolve(true); await tick()
  f.c.hide(); f.c.show(); await tick(); assert.equal(f.shown.length, 1)
  const restarted = fixture(f.storage); restarted.c.ready(); restarted.c.show(); await tick()
  assert.equal(restarted.shown.length, 0, 'acknowledgement survives restart')
  f.set(item('notice2')); f.c.hide(); f.c.show(); await tick()
  assert.equal(f.shown.length, 2, 'new document prompts again')
  f.shown[1].resolve(false); await tick(); assert.equal(f.storage.has('notice2'), false)
  f.c.hide(); f.c.show(); await tick(); assert.equal(f.shown.length, 3, 'unconfirmed modal retries next opening')
  f.shown[2].resolve(true); await tick()
  const broken = fixture(); broken.failWrite(); broken.c.ready(); broken.c.show(); await tick()
  broken.shown[0].resolve(true); await tick(); assert.equal(broken.errors(), 1)
  assert.equal(broken.storage.size, 0, 'failed storage never claims acknowledgement')
  const stale = fixture(); let finish
  stale.fetchWith(() => new Promise(resolve => { finish = resolve })); stale.c.ready(); stale.c.show(); await tick()
  stale.c.hide(); finish(item()); await tick(); assert.equal(stale.shown.length, 0, 'no modal in background')
  const offline = fixture(); offline.fetchWith(async () => { throw Error('offline') }); offline.c.ready(); offline.c.show(); await tick()
  assert.equal(offline.shown.length, 0)
  assert.equal(out.parseAnnouncement({ ...item(), content: 'x'.repeat(2001) }), null)

  // Exercise query filtering, ordering and projection, not just a preselected DB result.
  let rows = [
    { _id: 'older', status: 'published', publishedAt: 100, title: '旧公告', content: '旧内容' },
    { _id: 'latest', status: 'published', publishedAt: 200, title: '新公告', content: '新内容', internalNote: 'private' },
    { _id: 'draft', status: 'draft', publishedAt: 300, title: '草稿', content: '草稿' },
    { _id: 'future', status: 'published', publishedAt: 500, title: '未来', content: '未来' },
  ]
  const db = { command: { lte: value => ({ lte: value }) }, collection(name) {
    assert.equal(name, 'xq_announcements')
    return { where(filter) { const sorts = []; let limit
      return { orderBy(key, direction) { sorts.push([key, direction]); return this }, limit(n) { limit = n; return this },
        async get() { return { data: rows.filter(r => r.status === filter.status && r.publishedAt <= filter.publishedAt.lte)
          .sort((a,b) => { for (const [k,d] of sorts) { if (a[k] !== b[k]) return (a[k] > b[k] ? 1 : -1) * (d === 'desc' ? -1 : 1) }; return 0 }).slice(0,limit) } } }
    } }
  } }
  assert.deepEqual(await latestAnnouncement(db, 400), { id: 'latest', title: '新公告', content: '新内容', publishedAt: 200 })
  rows[1].expiresAt = 350; assert.equal(await latestAnnouncement(db,400),null, 'expired latest does not resurrect older announcements')
  rows[1].expiresAt = null; rows[1].content = ''; assert.equal(await latestAnnouncement(db,400),null)

  process.env.XQ_APP_ID = 'wx0000000000000000'
  const { createHandler } = require('../cloudfunctions/ledger/handler')
  const { mockDB } = require('./mock-db.cjs')
  const database = mockDB(), handler = createHandler(database)
  const context = { APPID: process.env.XQ_APP_ID, OPENID: 'announcement-test' }
  await database.collection('xq_announcements').doc('notice').set({ data: { status: 'published', publishedAt: 1000, title: '公告', content: '内容' } })
  assert.equal((await handler({ action: 'announcementLatest' }, context)).announcement.id, 'notice', 'no app login required')
  assert.equal((await handler({ action: 'announcementLatest' }, {})).code, 'AUTH')
  const login = await handler({ action: 'login' }, context)
  const denied = await handler({ action: 'membershipCreateOrder', token: login.token, accountId: login.accountId }, context)
  assert.equal(denied.code, 'UNAVAILABLE', 'old clients cannot create new orders')
  console.log('PASS announcements: publish filtering, public projection, acknowledgement persistence, lifecycle races, failures and paused purchase gate')
})().catch(e => { console.error(e); process.exitCode = 1 })
