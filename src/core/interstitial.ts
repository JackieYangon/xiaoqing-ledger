// One controller lives for the entire mini-program process.
export function createStartupAd(create: () => any, allowed: () => boolean) {
  let ad: any = null, attempted = false, loaded = false, failed = false
  function show() {
    if (!loaded || attempted || failed || !allowed()) return
    attempted = true
    try { Promise.resolve(ad.show()).catch(() => { failed = true }) }
    catch { failed = true }
  }
  return () => {
    if (attempted || failed || !allowed()) return
    if (ad) { show(); return }
    try {
      ad = create()
      ad.onLoad(() => { loaded = true; show() })
      ad.onError(() => { failed = true })
      ad.onClose(() => {})
    } catch { failed = true }
  }
}
