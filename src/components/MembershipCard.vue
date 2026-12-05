<script setup lang="ts">
import { authenticated } from '@/services/auth'
import { adFree, membershipReady, membershipExpiryLabel, openMembership } from '@/services/membership'
</script>
<template>
  <view class="membership-card" role="button" @tap="openMembership">
    <view class="membership-copy">
      <view class="membership-title">{{ adFree ? '免广告权益生效中' : '免广告，安心记账' }}</view>
      <view class="membership-subtitle">{{ adFree ? '有效期至 ' + membershipExpiryLabel : authenticated && !membershipReady ? '查看免广告月卡与个人权益' : '¥9.90 / 30 天 · 单次购买' }}</view>
    </view>
    <text class="membership-link">{{ adFree ? '查看权益' : '去开通' }} ›</text>
  </view>
</template>
<style scoped>
.membership-card { display: flex; align-items: center; gap: 20rpx; margin-top: 22rpx; padding: 26rpx 28rpx; border: 1rpx solid #d6e9dd; border-radius: 26rpx; background: linear-gradient(110deg, #edf7ee, #f9f6eb); }
.membership-copy { flex: 1; min-width: 0; }
.membership-title { color: #275e49; font-size: 27rpx; font-weight: 600; }
.membership-subtitle { margin-top: 8rpx; color: #708574; font-size: 21rpx; line-height: 1.6; overflow-wrap: anywhere; }
.membership-link { flex-shrink: 0; color: #16846b; font-size: 24rpx; }
</style>
