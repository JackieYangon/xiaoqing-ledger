<script setup lang="ts">
import { MEMBERSHIP_ENABLED } from '@/config/features'
import { VIP_PLAN, VIP_PRICE } from '@/config/membership'
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import SessionNotice from '@/components/SessionNotice.vue'
import { authenticated, authError, authStatus, browseReady, ensureSession, login } from '@/services/auth'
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
async function loadAccount() {
  if (!(await ensureSession())) return
  await refreshMembership()
  // 即使订单列表暂时不可用，也要先核对本机待确认的付款。
  try { await recoverMembershipPurchase() }
  finally { await loadMembershipOrders() }
}
function reload() {
  if (MEMBERSHIP_ENABLED) return run(loadAccount)
}
function signIn() {
  return run(async () => {
    if (!(await login())) throw new Error(authError.value || '登录未完成，请重试')
    await loadAccount()
  })
}
function buy() {
  if (canPurchase.value) return run(purchaseMembership)
}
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
  <view v-else-if="browseReady || authStatus === 'signingIn'" class="page membership-page">
    <view class="membership-hero">
      <view class="eyebrow">小青账本 · VIP 月卡</view>
      <view class="hero-title">个人和群组账本均免页内广告</view>
      <view class="price"><text class="currency">¥</text>{{ VIP_PRICE }}<text class="duration">/ {{ VIP_PLAN.durationDays }} 天</text></view>
      <view class="hero-caption">单次购买，不自动续费</view>
    </view>
    <view v-if="authenticated" class="card entitlement">
      <view class="row">
        <text class="entitlement-title">{{ !membershipReady ? '正在核对 VIP 权益' : adFree ? 'VIP 月卡生效中' : membership.expiresAt ? 'VIP 月卡已到期' : '尚未开通 VIP 月卡' }}</text>
        <button class="text-btn" :disabled="busy || purchaseBusy" @tap="reload">刷新</button>
      </view>
      <view v-if="membershipReady && membership.expiresAt" class="muted small">有效期至 {{ membershipExpiryLabel }}（北京时间）</view>
    </view>
    <view class="card benefits">
      <view class="section heading">购买须知</view>
      <view class="scope">仅免小程序页内广告。微信启动封面广告仍可能展示。</view>
      <view class="benefit"><text class="check">✓</text><text>支付确认后生效 {{ VIP_PLAN.durationDays }} 天。提前续费从原到期时间顺延。</text></view>
      <view class="benefit"><text class="check">✓</text><text>换手机后登录同一账号仍有效，群组其他成员不共享权益。</text></view>
      <view v-if="isIOS" class="muted small support-note">苹果端购买需使用中国大陆的 App Store 账户。</view>
    </view>
    <view v-if="error || membershipError" class="error">{{ error || membershipError }}</view>
    <view v-if="purchaseNotice" class="notice">{{ purchaseNotice }}</view>
    <button v-if="!authenticated && cloudEnabled" class="primary purchase" :loading="busy" :disabled="busy" @tap="signIn">登录后开通</button>
    <button v-else class="primary purchase" :disabled="!canPurchase || busy || purchaseBusy" :loading="purchaseBusy" @tap="buy">
      {{ purchaseBusy ? '正在确认支付…' : (adFree ? '续费 VIP 月卡' : '开通 VIP 月卡') + ' · ¥' + VIP_PRICE }}
    </button>
    <view v-if="!authenticated && cloudEnabled" class="muted small purchase-hint">登录不会扣费，确认购买后才会发起支付。</view>
    <view v-else-if="purchaseUnavailableReason && !membershipError" class="muted small purchase-hint">{{ purchaseUnavailableReason }}</view>
    <view v-else-if="canPurchase" class="muted small purchase-hint">支付结果未确认时请先核对订单，避免重复购买。</view>
    <view v-if="authenticated" class="card orders">
      <view class="row"><view class="section heading">购买记录</view><button class="text-btn" :disabled="busy || purchaseBusy" @tap="reload">刷新</button></view>
      <view v-if="!membershipOrders.length" class="empty">暂无购买记录</view>
      <view v-for="order in membershipOrders" :key="order.id" class="order">
        <view class="row"><text>VIP 月卡 · {{ order.durationDays }} 天</text><text class="order-status">{{ statuses[order.status] }}</text></view>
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
      <view class="muted small">支付后若未开通，请先刷新购买记录并核对支付结果。仍未到账时，可提供订单号联系客服。退款后将扣回对应的剩余权益时长。</view>
      <view v-if="isIOS" class="muted small support-note">苹果端订单请在 App Store 的购买记录中申请退款，退款结果由 Apple 审核。</view>
      <view v-else class="muted small support-note">如需退款，请提供订单号联系客服，核对订单和权益使用情况后处理。</view>
      <!-- #ifdef MP-WEIXIN -->
      <button class="secondary contact" open-type="contact">联系客服</button>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <view class="muted small support-note">请在微信小程序中联系小青账本客服。</view>
      <!-- #endif -->
    </view>
  </view>
</template>
<style scoped>
.membership-hero { position: relative; overflow: hidden; padding: 34rpx; border-radius: 34rpx; background: linear-gradient(120deg, #174f42, #287e5e); color: #fff; }
.membership-hero::after { content: ''; position: absolute; right: -150rpx; bottom: -240rpx; width: 410rpx; height: 410rpx; border: 2rpx solid #fae2ab45; border-radius: 50%; box-shadow: 0 0 0 28rpx #fae2ab0d, 0 0 0 56rpx #fae2ab0d; }
.eyebrow { font-size: 24rpx; color: #ffdf96; font-weight: 600; }
.hero-title { margin-top: 16rpx; font-size: 34rpx; font-weight: 600; }
.price { display: flex; align-items: baseline; gap: 10rpx; margin-top: 22rpx; font-size: 72rpx; line-height: 1.3; font-weight: 650; font-variant-numeric: tabular-nums; }
.currency { font-size: 34rpx; font-weight: 400; }
.duration { margin-left: 8rpx; font-size: 25rpx; color: #d5e9da; font-weight: 400; }
.hero-caption { margin-top: 10rpx; color: #c5e3cf; font-size: 23rpx; }
.heading { margin: 0; font-size: 29rpx; }
.entitlement-title { flex: 1; font-size: 27rpx; font-weight: 600; }
.entitlement .muted { margin-top: 10rpx; }
.benefit { display: flex; gap: 16rpx; margin-top: 16rpx; font-size: 25rpx; line-height: 1.65; }
.check { color: #16846b; font-weight: 700; }
.scope { margin-top: 18rpx; padding: 16rpx 20rpx; color: #755121; background: #fff5df; border-radius: 16rpx; font-size: 25rpx; line-height: 1.65; }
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
