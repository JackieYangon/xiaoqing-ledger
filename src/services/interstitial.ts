import { INTERSTITIAL_ENABLED } from '@/config/features'
import { ref, watch } from 'vue'
import { onShow, onHide, onReady, onUnload } from '@dcloudio/uni-app'
import { AD_MODE, AD_INTERSTITIAL_UNIT_ID } from '@/config/ads'
import { shouldShowAds } from './membership'
import { createStartupAd } from '@/core/interstitial'
declare const wx: any
const visible = ref(false), ready = ref(false)
const attempt = createStartupAd(() => wx.createInterstitialAd({ adUnitId: AD_INTERSTITIAL_UNIT_ID }),
  () => visible.value && ready.value && shouldShowAds.value && AD_MODE === 'managed' && !!AD_INTERSTITIAL_UNIT_ID)
export function useStartupInterstitial() {
  if (!INTERSTITIAL_ENABLED) return
  // #ifdef MP-WEIXIN
  const stop = watch([visible, ready, shouldShowAds], () => {
    if (typeof wx !== 'undefined' && typeof wx.createInterstitialAd === 'function') attempt()
  }, { flush: 'post' })
  onShow(() => { visible.value = true })
  onReady(() => { ready.value = true })
  onHide(() => { visible.value = false })
  onUnload(() => { visible.value = false; ready.value = false; stop() })
  // #endif
}
