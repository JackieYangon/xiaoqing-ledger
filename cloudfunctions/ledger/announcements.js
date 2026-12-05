// Only this public projection is exposed. Publishing remains an administrator DB operation.
async function latestAnnouncement(db, now = Date.now()) {
  const result = await db.collection('xq_announcements')
    .where({ status: 'published', publishedAt: db.command.lte(now) })
    .orderBy('publishedAt', 'desc').orderBy('_id', 'desc').limit(1).get()
  const item = result.data?.[0]
  if (!item || typeof item._id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(item._id) ||
      typeof item.title !== 'string' || !item.title.trim() || item.title.length > 60 ||
      typeof item.content !== 'string' || !item.content.trim() || item.content.length > 2000 ||
      !Number.isSafeInteger(item.publishedAt) || item.publishedAt <= 0 || item.publishedAt > now ||
      (item.expiresAt != null && (!Number.isSafeInteger(item.expiresAt) || item.expiresAt <= now))) return null
  return { id: item._id, title: item.title, content: item.content, publishedAt: item.publishedAt }
}
module.exports = { latestAnnouncement }
