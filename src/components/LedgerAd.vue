<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onPageHide, onPageShow } from '@dcloudio/uni-app'
import { AD_PLACEMENTS, hasConfiguredAds, type AdPlacement } from '@/config/ads'
import { shouldShowAds } from '@/services/membership'
import { splashPending } from '@/services/splash-ad'

const props = defineProps<{ placement: AdPlacement }>()
const visible = ref(true)
const closed = ref(false)
const loaded = ref(false)
const settled = ref(false)
onPageHide(() => { visible.value = false })
onPageShow(() => { visible.value = true })
const slot = computed(() => {
  if (!hasConfiguredAds || !visible.value || closed.value || splashPending.value || !shouldShowAds.value)
    return null
  const ad = AD_PLACEMENTS[props.placement]
  return ad?.unitId ? ad : null
})
// 快速切换筛选条件时只加载最后一个广告位，切换前先卸载旧组件。
watch(slot, (ad, _, onCleanup) => {
  loaded.value = false
  settled.value = false
  if (!ad) return
  const timer = setTimeout(() => { settled.value = true }, 350)
  onCleanup(() => clearTimeout(timer))
}, { immediate: true })
</script>
<template>
  <!-- #ifdef MP-WEIXIN -->
  <view v-if="slot && settled" class="ledger-ad" :class="{ loaded, banner: slot.type === 'banner' }">
    <ad-custom
      v-if="slot.type === 'custom'"
      :unit-id="slot.unitId"
      @load="loaded = true"
      @error="loaded = false"
      @close="closed = true"
    />
    <ad
      v-else
      ad-type="banner"
      :unit-id="slot.unitId"
      @load="loaded = true"
      @error="loaded = false"
      @close="closed = true"
    />
  </view>
  <!-- #endif -->
</template>
<style scoped>
.ledger-ad { width: 100%; }
.ledger-ad.loaded { margin: 48rpx 0 24rpx; }
/* 窄屏时借用页面两侧留白，满足横幅最小宽度。 */
@media (max-width: 330px) {
  .ledger-ad.banner { width: 300px; margin-left: calc(50% - 150px); }
}
</style>
