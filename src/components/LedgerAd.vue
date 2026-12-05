<script setup lang="ts">
import { ref, watch } from 'vue'
import { AD_MODE, AD_CUSTOM_UNIT_ID } from '@/config/ads'
import { CUSTOM_ADS_ENABLED } from '@/config/features'
import { shouldShowAds } from '@/services/membership'
const props = withDefaults(defineProps<{ unitId?: string }>(), { unitId: '' })
const failed = ref(false)
watch(() => props.unitId, () => { failed.value = false })
function openMembership() { uni.navigateTo({ url: '/pages/membership/index' }) }
</script>
<template>
  <!-- #ifdef MP-WEIXIN -->
  <view v-if="CUSTOM_ADS_ENABLED && AD_MODE === 'managed' && (AD_CUSTOM_UNIT_ID || unitId) && shouldShowAds && !failed" class="ledger-ad">
    <view class="ad-heading">
      <text>广告</text>
      <button class="text-btn" @tap="openMembership">免广告 ›</button>
    </view>
    <ad-custom v-if="AD_CUSTOM_UNIT_ID" :unit-id="AD_CUSTOM_UNIT_ID" @error="failed = true" @close="failed = true" />
    <ad v-else :unit-id="unitId" @error="failed = true" />
  </view>
  <!-- #endif -->
</template>
<style scoped>
.ledger-ad { margin: 32rpx 0 24rpx; width: 100%; }
.ad-heading { display: flex; justify-content: space-between; align-items: center; padding: 12rpx 8rpx; color: #83958c; font-size: 22rpx; }
.ad-heading .text-btn { font-size: 23rpx; padding: 8rpx 12rpx; }
</style>
