const assert = require('node:assert/strict')
const { mockDB } = require('./mock-db.cjs')
const { readUser, ensureUser, profileDefault, profileId } = require('../cloudfunctions/ledger/users')
const { createFeatures } = require('../cloudfunctions/ledger/features')

;(async () => {
  const db = mockDB(), owner = 'a'.repeat(64), other = 'b'.repeat(64)
  const legacy = { ...profileDefault(owner), name: '原有昵称', version: 4 }
  const oldRef = db.collection('xq_books').doc(profileId(owner))
  await oldRef.set({ data: legacy })
  const oldSnapshot = (await oldRef.get()).data
  const preview = await readUser(db, owner)
  assert.equal(preview.name, legacy.name)
  assert.equal(db.all().has('xq_users/' + owner), false, 'transaction helper must not write')
  const [first, second] = await Promise.all([ensureUser(db, owner), ensureUser(db, owner)])
  assert.equal(first.type, 'user')
  assert.equal(first.schema, 1)
  assert.equal(first.owner, owner)
  assert.equal(first.version, legacy.version)
  assert.equal(first.createdAt, second.createdAt)
  assert.equal(first._id, undefined)
  assert.deepEqual((await oldRef.get()).data, oldSnapshot, 'migration retains legacy source')

  const membership = { plan: 'ad_free_30d', expiresAt: Date.now() + 86400000 }
  await db.collection('xq_users').doc(owner).set({ data: { ...first, membership } })
  const features = createFeatures(db)
  await features.handle({ action: 'profileSave', args: { name: '新昵称', version: 4, membership: { expiresAt: 0 } } }, owner)
  assert.deepEqual((await readUser(db, owner)).membership, membership)
  assert.deepEqual(Object.keys(await features.publicProfile(owner)).sort(), ['avatar', 'id', 'name', 'version'])
  assert.deepEqual(Object.keys(await features.author(owner)).sort(), ['avatar', 'id', 'name'])
  assert.equal((await features.profile(owner)).name, '新昵称')
  assert.deepEqual((await oldRef.get()).data, oldSnapshot, 'profile updates never overwrite old source')

  const group = await features.handle({ action: 'groupCreate', args: { name: '测试群组', requestId: 'users_group_create_1' } }, owner)
  const invite = await features.handle({ action: 'groupInvite', args: { groupId: group.groupId } }, owner)
  const otherUser = await ensureUser(db, other)
  await db.collection('xq_users').doc(other).set({ data: { ...otherUser, membership } })
  await features.handle({ action: 'groupJoin', args: { code: invite.code } }, other)
  assert.deepEqual((await readUser(db, owner)).membership, membership)
  assert.deepEqual((await readUser(db, other)).membership, membership)
  assert.deepEqual((await readUser(db, other)).groups, [group.groupId])
  const details = await features.handle({ action: 'groupDetails', args: { groupId: group.groupId } }, other)
  assert.equal(details.members.some((member) => 'membership' in member || 'groups' in member), false)
  await features.handle({ action: 'groupLeave', args: { groupId: group.groupId } }, other)
  assert.deepEqual((await readUser(db, other)).groups, [])
  assert.deepEqual((await readUser(db, other)).membership, membership)
  await features.handle({ action: 'groupDelete', args: { groupId: group.groupId } }, owner)
  assert.deepEqual((await readUser(db, owner)).groups, [])
  assert.deepEqual((await readUser(db, owner)).membership, membership)

  // A partially created entitlement document must recover the old profile,
  // retaining payment fields instead of replacing them with defaults.
  const partialDB = mockDB()
  await partialDB.collection('xq_books').doc(profileId(owner)).set({ data: legacy })
  await partialDB.collection('xq_users').doc(owner).set({ data: { owner, membership } })
  const merged = await ensureUser(partialDB, owner)
  assert.equal(merged.name, legacy.name)
  assert.deepEqual(merged.membership, membership)

  for (const bad of [
    { ...legacy, owner: other },
    { ...legacy, name: 123 },
    { ...legacy, groups: 'not-an-array' },
    { ...legacy, version: -1 },
  ]) {
    const corruptDB = mockDB()
    const ref = corruptDB.collection('xq_books').doc(profileId(owner))
    await ref.set({ data: bad })
    const before = (await ref.get()).data
    await assert.rejects(ensureUser(corruptDB, owner), { code: 'USER_DATA_INVALID' })
    assert.deepEqual((await ref.get()).data, before)
    assert.equal(corruptDB.all().has('xq_users/' + owner), false)
  }
  const corruptCurrent = mockDB()
  const corruptRef = corruptCurrent.collection('xq_users').doc(owner)
  await corruptRef.set({ data: { ...legacy, type: 'user', groups: null, membership } })
  const corruptBefore = (await corruptRef.get()).data
  await assert.rejects(ensureUser(corruptCurrent, owner), { code: 'USER_DATA_INVALID' })
  assert.deepEqual((await corruptRef.get()).data, corruptBefore)

  const failureDB = mockDB()
  const failureRef = failureDB.collection('xq_books').doc(profileId(owner))
  await failureRef.set({ data: legacy })
  const failureBefore = (await failureRef.get()).data
  failureDB.setFail(true)
  await assert.rejects(ensureUser(failureDB, owner), /write failed/)
  assert.deepEqual((await failureRef.get()).data, failureBefore)
  assert.equal(failureDB.all().has('xq_users/' + owner), false)
  failureDB.setFail(false)
  assert.equal((await ensureUser(failureDB, owner)).name, legacy.name)
  console.log('PASS users: safe legacy migration, pure transaction reads, creation races, membership preservation, public-field isolation, group lifecycle and corrupt/write-failure protection')
})().catch((error) => { console.error(error); process.exitCode = 1 })
