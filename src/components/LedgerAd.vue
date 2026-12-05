<script setup lang="ts">
import { ref, watch } from 'vue'
import { AD_MODE } from '@/config/ads'
import { shouldShowAds } from '@/services/membership'
const props = defineProps<{ unitId: string }>()
const failed = ref(false)
watch(() => props.unitId, () => { failed.value = false })
function openMembership() { uni.navigateTo({ url: '/pages/membership/index' }) }
</script>
<template>
  <!-- #ifdef MP-WEIXIN -->
  <view v-if="AD_MODE === 'managed' && unitId && shouldShowAds && !failed" class="ledger-ad">
    <view class="ad-heading">
      <text>广告</text>
      <button class="text-btn" @tap="openMembership">免广告 ›</button>
    </view>
    <ad :unit-id="unitId" @error="failed = true" />
  </view>
  <!-- #endif -->
</template>
<style scoped>
.ledger-ad { margin-top: 24rpx; overflow: hidden; border-radius: 20rpx; }
.ad-heading { display: flex; justify-content: space-between; align-items: center; padding: 12rpx 8rpx; color: #83958c; font-size: 22rpx; }
.ad-heading .text-btn { font-size: 23rpx; padding: 8rpx 12rpx; }
</style>
