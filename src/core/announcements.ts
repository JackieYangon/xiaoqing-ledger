export type Announcement = { id: string; title: string; content: string; publishedAt: number }
export function parseAnnouncement(value: any): Announcement | null {
  if (!value || typeof value.id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value.id) ||
      typeof value.title !== 'string' || !value.title.trim() || value.title.length > 60 ||
      typeof value.content !== 'string' || !value.content.trim() || value.content.length > 2000 ||
      !Number.isSafeInteger(value.publishedAt) || value.publishedAt <= 0) return null
  return { id: value.id, title: value.title, content: value.content, publishedAt: value.publishedAt }
}
type Dependencies = {
  fetch(): Promise<unknown>
  acknowledged(id: string): boolean
  acknowledge(id: string): void
  show(item: Announcement): Promise<boolean>
  storageError(): void
}
// One check per foreground visit, with a single modal even when several pages become ready.
export function createAnnouncementController(deps: Dependencies) {
  let foreground = false, ready = false, visit = 0, checked = -1, running = false
  async function check() {
    if (!foreground || !ready || running || checked === visit) return
    const attempt = visit
    checked = visit
    running = true
    try {
      const item = parseAnnouncement(await deps.fetch())
      if (!foreground || attempt !== visit || !item) return
      if (deps.acknowledged(item.id)) return
      if (await deps.show(item)) {
        try { deps.acknowledge(item.id) } catch { deps.storageError() }
      }
    } catch {
      // Offline, malformed data, or unavailable storage never blocks bookkeeping.
    } finally {
      running = false
      if (foreground && attempt !== visit) void check()
    }
  }
  return {
    show() { if (!foreground) { foreground = true; visit++ }; void check() },
    hide() { foreground = false },
    ready() { ready = true; void check() },
    check,
  }
}
