import { ref } from 'vue'
import { AD_SPLASH_ENABLED } from '@/config/ads'

declare const wx: any

// 封面由微信投放。这里只在启动时查询状态，避免同时加载页内广告。
export const splashPending = ref(false)
let retry: ReturnType<typeof setTimeout> | undefined
let timeout: ReturnType<typeof setTimeout> | undefined

export function stopSplashCheck() {
  clearTimeout(retry)
  clearTimeout(timeout)
  splashPending.value = false
}

export function checkSplashAd() {
  if (!AD_SPLASH_ENABLED || typeof wx === 'undefined' ||
      typeof wx.getShowSplashAdStatus !== 'function') return
  try {
    const sdk = wx.getAppBaseInfo?.().SDKVersion || wx.getSystemInfoSync().SDKVersion
    const [major, minor, patch] = sdk.split('.').map(Number)
    if (!(major > 3 || (major === 3 && (minor > 7 || (minor === 7 && patch >= 8))))) return
  } catch { return }

  splashPending.value = true
  // 接口无回调或状态迟迟未定时也只延后页内广告，绝不阻塞登录、页面或记账。
  timeout = setTimeout(stopSplashCheck, 5000)
  function query() {
    try {
      wx.getShowSplashAdStatus({
        success({ status }: { status: string }) {
          if (!splashPending.value) return
          if (status === 'pending' || status === 'unknown') retry = setTimeout(query, 500)
          else stopSplashCheck()
        },
        fail: stopSplashCheck,
      })
    } catch { stopSplashCheck() }
  }
  query()
}
