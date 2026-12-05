const profileId = (owner) => 'profile_' + owner
const profileDefault = (owner) => ({
  type: 'profile',
  owner,
  name: '微信用户 · ' + owner.slice(0, 8),
  avatar: '',
  groups: [],
  version: 0,
})

const invalid = () => {
  const error = new Error('用户资料校验失败，原始资料已保留')
  error.code = 'USER_DATA_INVALID'
  error.exposed = true
  throw error
}

async function getDocument(ref) {
  const result = await ref.get()
  const raw = Array.isArray(result.data) ? result.data[0] : result.data
  if (raw == null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) invalid()
  const { _id, ...data } = raw
  return data
}

function validateProfile(profile, owner) {
  if (
    profile.owner !== owner ||
    typeof profile.name !== 'string' || profile.name.length > 24 ||
    typeof profile.avatar !== 'string' || profile.avatar.length > 4096 ||
    !Array.isArray(profile.groups) || profile.groups.length > 20 ||
    profile.groups.some((id) => typeof id !== 'string' || !/^group_[a-f0-9]{32}$/.test(id)) ||
    new Set(profile.groups).size !== profile.groups.length ||
    !Number.isSafeInteger(profile.version) || profile.version < 0
  ) invalid()
}

// Reads are kept separate from writes so callers can compose this with payment
// and group transactions without writing before the rest of their reads.
async function loadUser(tx, owner) {
  if (typeof owner !== 'string' || !owner) invalid()
  const current = await getDocument(tx.collection('xq_users').doc(owner))
  if (current && (
    (current.owner !== undefined && current.owner !== owner) ||
    (current.type !== undefined && !['user', 'profile'].includes(current.type)) ||
    (current.schema !== undefined && current.schema !== 1)
  )) invalid()

  const fields = ['name', 'avatar', 'groups', 'version']
  const hasProfile = current && fields.some((key) => Object.hasOwn(current, key))
  let profile = current
  if (!hasProfile) {
    profile = await getDocument(tx.collection('xq_books').doc(profileId(owner)))
    if (profile && profile.type !== 'profile') invalid()
    profile = profile || profileDefault(owner)
  }
  validateProfile(profile, owner)
  const now = new Date().toISOString()
  const data = {
    ...(current || {}),
    type: 'user',
    schema: 1,
    owner,
    name: profile.name,
    avatar: profile.avatar,
    groups: [...profile.groups],
    version: profile.version,
    createdAt: current?.createdAt || now,
    updatedAt: current?.updatedAt || now,
  }
  return {
    data,
    needsWrite: !current || !hasProfile || current.type !== 'user' ||
      current.schema !== 1 || !current.createdAt || !current.updatedAt,
  }
}

async function readUser(tx, owner) {
  return (await loadUser(tx, owner)).data
}

async function ensureUser(db, owner) {
  const result = await db.runTransaction(async (tx) => {
    const { data, needsWrite } = await loadUser(tx, owner)
    if (needsWrite) await tx.collection('xq_users').doc(owner).set({ data })
    return data
  })
  return result.result || result
}

module.exports = { readUser, ensureUser, profileId, profileDefault }
