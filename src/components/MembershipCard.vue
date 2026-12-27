<script setup lang="ts">
import { MEMBERSHIP_ENABLED } from '@/config/features'
import { VIP_PLAN, VIP_PRICE } from '@/config/membership'
import { authenticated } from '@/services/auth'
import { adFree, canPurchase, membershipExpiryLabel, openMembership } from '@/services/membership'
</script>
<template>
  <view v-if="MEMBERSHIP_ENABLED" class="membership-card" hover-class="pressed" role="button" @tap="openMembership">
    <view class="crown" aria-hidden="true" />
    <view class="membership-copy">
      <view class="membership-title">VIP 月卡 · 免页内广告</view>
      <view v-if="adFree" class="membership-subtitle">有效期至 {{ membershipExpiryLabel }}</view>
      <view v-else class="membership-subtitle">¥{{ VIP_PRICE }} / {{ VIP_PLAN.durationDays }} 天 · 保留启动封面广告</view>
    </view>
    <text class="membership-link">{{ adFree ? '查看权益' : !authenticated || canPurchase ? '去开通' : '查看详情' }} ›</text>
  </view>
</template>
<style scoped>
.membership-card { display: flex; align-items: center; gap: 18rpx; margin-top: 22rpx; padding: 22rpx 24rpx; border: 1rpx solid #eddfbd; border-radius: 26rpx; background: linear-gradient(112deg, #fff3d8, #fffaf0); }
.pressed { opacity: .8; }
.crown { flex: none; width: 62rpx; height: 62rpx; border-radius: 20rpx; background: #235844 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%23f9d684' d='M3 8l7 5 6-9 6 9 7-5-3 14H6zM6 24h20v3H6z'/%3E%3C/svg%3E") center / 40rpx 40rpx no-repeat; }
.membership-copy { flex: 1; min-width: 0; }
.membership-title { color: #503918; font-size: 27rpx; font-weight: 650; }
.membership-subtitle { margin-top: 5rpx; color: #78613c; font-size: 22rpx; line-height: 1.5; overflow-wrap: anywhere; }
.membership-link { flex-shrink: 0; padding: 10rpx 16rpx; border-radius: 30rpx; background: #f9e6b8; color: #6b4812; font-size: 23rpx; font-weight: 600; }
</style>
