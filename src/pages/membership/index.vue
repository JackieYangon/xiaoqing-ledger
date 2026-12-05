<script setup lang="ts">
import { MEMBERSHIP_ENABLED } from '@/config/features'
// import LedgerAd from '@/components/LedgerAd.vue'
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import SessionNotice from '@/components/SessionNotice.vue'
import { authenticated, ensureSession, toLogin } from '@/services/auth'
import { cloudEnabled } from '@/services/cloud-transport'
import {
  adFree, membership, membershipReady, membershipExpiryLabel, membershipError, purchaseBusy,
  purchaseNotice, canPurchase, purchaseUnavailableReason, membershipOrders,
  nextOrdersBefore, isIOS, refreshMembership, loadMembershipOrders,
  recoverMembershipPurchase, purchaseMembership, checkMembershipOrder, formatMembershipDate,
} from '@/services/membership'
const busy = ref(false), error = ref('')
const statuses = { pending: '待支付确认', paid: '已开通', closed: '已关闭', refunded: '已退款' }
async function run(fn: () => Promise<void>) {
  if (busy.value || purchaseBusy.value) return
  busy.value = true
  error.value = ''
  try { await fn() } catch (e) { error.value = e instanceof Error ? e.message : '操作失败，请重试' }
  finally { busy.value = false }
}
async function reload() {
  if (!MEMBERSHIP_ENABLED) return
  await run(async () => {
    if (!(await ensureSession())) return
    await refreshMembership()
    await loadMembershipOrders()
    await recoverMembershipPurchase()
  })
}
function buy() { void run(purchaseMembership) }
function more() { void run(() => loadMembershipOrders(true)) }
function checkOrder(id: string) {
  void run(async () => {
    const order = await checkMembershipOrder(id)
    uni.showToast({ title: statuses[order.status], icon: 'none' })
  })
}
function copyOrder(id: string) {
  uni.setClipboardData({ data: id, fail: () => { error.value = '复制失败，请重试' } })
}
onShow(reload)
</script>
<template>
  <SessionNotice />
  <view v-if="!MEMBERSHIP_ENABLED" class="page"><view class="card">会员功能暂未开放</view></view>
  <view v-else class="page membership-page">
    <view class="title">免广告月卡</view>
    <view class="membership-hero">
      <view class="eyebrow">小青账本 · 个人权益</view>
      <view class="hero-title">安静一点，专心记账</view>
      <view class="price"><text class="currency">¥</text>9.90<text class="duration">/ 30 天</text></view>
      <view class="hero-caption">单次购买，不自动续费</view>
    </view>
    <view v-if="authenticated" class="card entitlement">
      <view class="row">
        <text class="entitlement-title">{{ !membershipReady ? '会员权益待确认' : adFree ? '免广告权益生效中' : membership.expiresAt ? '免广告权益已到期' : '当前免广告权益' }}</text>
        <button class="text-btn" :disabled="busy || purchaseBusy" @tap="reload">刷新</button>
      </view>
      <view v-if="membership.expiresAt" class="muted small">有效期至 {{ membershipExpiryLabel }}（北京时间）</view>
      <view v-else class="muted small">开通后，权益跟随当前账号生效。</view>
    </view>
    <view class="card benefits">
      <view class="section heading">月卡包含什么</view>
      <view class="benefit"><text class="check">✓</text><text>30 天内免除小青账本小程序内接入的广告</text></view>
      <view class="benefit"><text class="check">✓</text><text>同一账号换手机仍然有效，个人和群组账本均适用</text></view>
      <view class="benefit"><text class="check">✓</text><text>提前续费从原到期时间延长，不损失剩余天数</text></view>
      <view class="muted small scope">权益仅属于购买账号，不自动共享给群组其他成员。每次购买增加 30 天，自支付确认并开通后计时。</view>
    </view>
    <view v-if="error || membershipError" class="error">{{ error || membershipError }}</view>
    <view v-if="purchaseNotice" class="notice">{{ purchaseNotice }}</view>
    <button v-if="!authenticated && cloudEnabled" class="primary purchase" @tap="toLogin">登录后开通</button>
    <button v-else class="primary purchase" :disabled="!canPurchase || busy || purchaseBusy" @tap="buy">
      {{ purchaseBusy ? '正在确认支付…' : adFree ? '续费 30 天 · ¥9.90' : '开通免广告 · ¥9.90 / 30天' }}
    </button>
    <view v-if="purchaseUnavailableReason" class="muted small purchase-hint">{{ purchaseUnavailableReason }}</view>
    <view class="muted small purchase-hint">到期不自动扣费；支付未确认时请先刷新订单，避免重复购买。</view>
    <view v-if="authenticated" class="card orders">
      <view class="row"><view class="section heading">购买记录</view><button class="text-btn" :disabled="busy || purchaseBusy" @tap="reload">刷新</button></view>
      <view v-if="!membershipOrders.length" class="empty">暂无购买记录</view>
      <view v-for="order in membershipOrders" :key="order.id" class="order">
        <view class="row"><text>免广告月卡 · {{ order.durationDays }} 天</text><text class="order-status">{{ statuses[order.status] }}</text></view>
        <view class="order-price">¥ {{ (order.priceCents / 100).toFixed(2) }}</view>
        <view class="muted small">{{ formatMembershipDate(order.createdAt) }}</view>
        <view class="muted small order-id">订单号：{{ order.id }}</view>
        <view class="order-actions">
          <button class="text-btn" @tap="copyOrder(order.id)">复制订单号</button>
          <button v-if="order.status === 'pending'" class="text-btn" :disabled="busy || purchaseBusy" @tap="checkOrder(order.id)">核对支付结果</button>
        </view>
      </view>
      <button v-if="nextOrdersBefore" class="text-btn more" :disabled="busy || purchaseBusy" @tap="more">加载更多</button>
    </view>
    <view class="card support">
      <view class="section heading">购买与售后</view>
      <view class="muted small">支付成功但权益未到账时，请先刷新权益和购买记录；仍未到账，可提供订单号联系客服核对。退款完成后，相应购买的免广告时长会被回收。</view>
      <view v-if="isIOS" class="muted small support-note">苹果端订单请在 App Store 的购买记录中申请退款，退款结果由 Apple 审核。</view>
      <view v-else class="muted small support-note">如需退款，请提供订单号联系客服，核对订单和权益使用情况后处理。</view>
      <!-- #ifdef MP-WEIXIN -->
      <button class="secondary contact" open-type="contact">联系客服</button>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <view class="muted small support-note">请在微信小程序中联系小青账本客服。</view>
      <!-- #endif -->
    </view>
    <!-- 自定义广告暂时停用：<LedgerAd /> -->
  </view>
</template>
<style scoped>
.membership-hero { padding: 34rpx; border-radius: 34rpx; background: linear-gradient(120deg, #174f42, #287e5e); color: #fff; }
.eyebrow { font-size: 23rpx; color: #c5e3cf; }
.hero-title { margin-top: 16rpx; font-size: 38rpx; font-weight: 600; }
.price { display: flex; align-items: baseline; gap: 10rpx; margin-top: 28rpx; font-size: 76rpx; line-height: 1.3; font-weight: 650; font-variant-numeric: tabular-nums; }
.currency { font-size: 34rpx; font-weight: 400; }
.duration { margin-left: 8rpx; font-size: 25rpx; color: #d5e9da; font-weight: 400; }
.hero-caption { margin-top: 10rpx; color: #c5e3cf; font-size: 23rpx; }
.heading { margin: 0; font-size: 29rpx; }
.entitlement-title { flex: 1; font-size: 27rpx; font-weight: 600; }
.entitlement .muted { margin-top: 10rpx; }
.benefit { display: flex; gap: 16rpx; margin-top: 24rpx; font-size: 26rpx; line-height: 1.7; }
.check { color: #16846b; font-weight: 700; }
.scope { margin-top: 26rpx; padding-top: 22rpx; border-top: 1rpx solid #edf1f0; line-height: 1.8; }
.purchase { margin-top: 26rpx; font-size: 29rpx; }
.purchase-hint { margin: 14rpx 10rpx 0; text-align: center; line-height: 1.7; }
.notice { margin-top: 20rpx; padding: 22rpx 26rpx; border-radius: 22rpx; background: #eaf5ee; color: #2a7055; font-size: 25rpx; line-height: 1.7; }
.order { padding: 26rpx 0; border-bottom: 1rpx solid #edf1f0; font-size: 25rpx; }
.order:last-child { border-bottom: 0; padding-bottom: 0; }
.order .row { gap: 16rpx; align-items: flex-start; }
.order-status { flex-shrink: 0; color: #16846b; font-size: 23rpx; }
.order-price { margin: 12rpx 0; font-size: 30rpx; font-weight: 600; }
.order-id { margin-top: 8rpx; overflow-wrap: anywhere; }
.order-actions { display: flex; gap: 22rpx; margin-top: 14rpx; flex-wrap: wrap; }
.order-actions button { margin: 0; padding: 0; font-size: 23rpx; }
.more { margin-top: 24rpx; }
.support .muted { line-height: 1.8; margin-top: 20rpx; }
.contact { margin-top: 24rpx; }
</style>
