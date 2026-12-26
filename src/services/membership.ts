import { MEMBERSHIP_ENABLED } from '@/config/features'
import { computed, ref, watch } from 'vue'
import {
  authenticated, authenticatedCall, currentUser, ensureSession,
  onForegroundCheck, onSessionReady, onSessionReset,
} from './auth'
import { cloudEnabled } from './cloud-transport'
import { CLOUD_ENV } from '@/config/cloud'
import { hasConfiguredAds } from '@/config/ads'

declare const wx: any
export type MembershipOrder = {
  id: string; status: 'pending' | 'paid' | 'closed' | 'refunded'
  priceCents: number; durationDays: number; createdAt: number
  paidAt?: number | null; expiresAt?: number | null
}
type PendingPurchase = { requestId: string; orderId?: string }
export const membership = ref<{ active: boolean; expiresAt: number | null }>({ active: false, expiresAt: null })
export const membershipReady = ref(false)
export const membershipError = ref('')
export const purchaseBusy = ref(false)
export const purchaseNotice = ref('')
export const membershipOrders = ref<MembershipOrder[]>([])
export const nextOrdersBefore = ref<number | null>(null)
const configuredPayment = ref(false), configuredIOS = ref(false)
let generation = 0, refreshTask: Promise<void> | null = null
let expiryTimer: ReturnType<typeof setTimeout> | undefined
const expiresAt = computed(() => membership.value.expiresAt)
export const adFree = computed(() => authenticated.value && membershipReady.value && membership.value.active)
// An unverified account must never briefly show an ad to a paying member.
export const shouldShowAds = computed(() => authenticated.value && membershipReady.value && !adFree.value)
export const isIOS = computed(() => {
  try { return uni.getSystemInfoSync().platform === 'ios' } catch { return false }
})
export const paymentSupported = computed(() => {
  if (!cloudEnabled) return false
  // #ifdef MP-WEIXIN
  return typeof wx !== 'undefined' && typeof wx.requestVirtualPayment === 'function'
  // #endif
  // #ifndef MP-WEIXIN
  return false
  // #endif
})
export const canPurchase = computed(() => MEMBERSHIP_ENABLED && authenticated.value && membershipReady.value &&
  configuredPayment.value && hasConfiguredAds && paymentSupported.value && (!isIOS.value || configuredIOS.value))
export const purchaseUnavailableReason = computed(() => {
  if (!MEMBERSHIP_ENABLED) return '会员功能暂未开放'
  if (!cloudEnabled) return '请在微信小程序中开通免广告月卡'
  if (!authenticated.value) return '登录后即可查看和购买免广告权益'
  if (!membershipReady.value) return membershipError.value || '正在确认会员权益'
  if (!configuredPayment.value || !hasConfiguredAds) return '免广告月卡暂未开放购买'
  if (isIOS.value && !configuredIOS.value) return '当前暂未开放苹果端购买'
  if (!paymentSupported.value) return '当前微信版本不支持购买，请升级微信后重试'
  return ''
})
export function formatMembershipDate(value: number | null | undefined) {
  if (!value) return ''
  // Display the same explicit time zone on every device.
  const d = new Date(value + 8 * 3600000)
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}
export const membershipExpiryLabel = computed(() => formatMembershipDate(expiresAt.value))
function reset() {
  generation++
  if (expiryTimer) clearTimeout(expiryTimer)
  refreshTask = null
  membership.value = { active: false, expiresAt: null }
  membershipReady.value = false
  membershipError.value = ''
  configuredPayment.value = false
  configuredIOS.value = false
  membershipOrders.value = []
  nextOrdersBefore.value = null
  purchaseBusy.value = false
  purchaseNotice.value = ''
}
function check(owner: string, attempt: number) {
  if (generation !== attempt || currentUser.value?.accountId !== owner)
    throw new Error('账号已变化，请重新操作')
}
async function request(action: string, args = {}) {
  const accountId = currentUser.value?.accountId
  if (!accountId) throw new Error('请先登录')
  const result = await authenticatedCall({ action, args, accountId })
  if (!result?.ok) throw new Error(result?.message || '暂时无法连接会员服务，请稍后重试')
  return result
}
function adopt(result: any) {
  const m = result.membership
  if (!m || typeof m.active !== 'boolean' ||
      !(m.expiresAt === null || (Number.isSafeInteger(m.expiresAt) && m.expiresAt > 0)) ||
      !Number.isSafeInteger(result.serverTime)) throw new Error('会员响应无效，请刷新后重试')
  if (expiryTimer) clearTimeout(expiryTimer)
  const remaining = m.expiresAt === null ? 0 : Math.max(0, m.expiresAt - result.serverTime)
  membership.value = { active: m.active && remaining > 0, expiresAt: m.expiresAt }
  membershipReady.value = true
  membershipError.value = ''
  if (typeof result.paymentAvailable === 'boolean') configuredPayment.value = result.paymentAvailable
  if (typeof result.iosPaymentAvailable === 'boolean') configuredIOS.value = result.iosPaymentAvailable
  if (membership.value.active) {
    // Refresh long durations in bounded intervals; a timestamp is never trusted as a local purchase.
    expiryTimer = setTimeout(() => {
      membershipReady.value = false
      void refreshMembership()
    }, Math.min(remaining, 2147483647))
  }
}
export function refreshMembership(): Promise<void> {
  if (refreshTask) return refreshTask
  const attempt = generation, owner = currentUser.value?.accountId
  if (!owner || !cloudEnabled) return Promise.resolve()
  const task = (async () => {
    try {
      if (!(await ensureSession())) return
      check(owner, attempt)
      const result = await request('membershipStatus')
      check(owner, attempt)
      adopt(result)
    } catch (e) {
      if (generation === attempt && currentUser.value?.accountId === owner) {
        membershipReady.value = false
        membershipError.value = e instanceof Error ? e.message : '会员权益暂时无法确认，请重试'
      }
    }
  })()
  refreshTask = task
  void task.finally(() => { if (refreshTask === task) refreshTask = null })
  return task
}
export async function loadMembershipOrders(more = false) {
  const owner = currentUser.value?.accountId, attempt = generation
  if (!owner || !authenticated.value) return
  const result = await request('membershipOrders', more && nextOrdersBefore.value ? { before: nextOrdersBefore.value } : {})
  check(owner, attempt)
  if (!Array.isArray(result.orders)) throw new Error('订单响应无效，请重试')
  const unique = new Map<string, MembershipOrder>()
  for (const order of [...(more ? membershipOrders.value : []), ...result.orders]) unique.set(order.id, order)
  membershipOrders.value = [...unique.values()]
  nextOrdersBefore.value = Number.isSafeInteger(result.nextBefore) ? result.nextBefore : null
}
function pendingKey(owner: string) { return `xiaoqing.membership.pending.${CLOUD_ENV}.${owner}` }
function readPending(owner: string): PendingPurchase | null {
  const raw = uni.getStorageSync(pendingKey(owner))
  if (!raw) return null
  const value = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (!value || typeof value.requestId !== 'string' || !/^[a-zA-Z0-9_-]{12,100}$/.test(value.requestId) ||
      (value.orderId !== undefined && typeof value.orderId !== 'string'))
    throw new Error('有一笔购买记录暂时无法读取，请联系客服核对后再购买')
  return value
}
function savePending(owner: string, value: PendingPurchase) {
  try { uni.setStorageSync(pendingKey(owner), JSON.stringify(value)) } catch {
    throw new Error('无法保存购买记录，请检查本机存储后重试')
  }
}
function clearPending(owner: string) { uni.removeStorageSync(pendingKey(owner)) }
export async function checkMembershipOrder(orderId: string): Promise<MembershipOrder> {
  const owner = currentUser.value?.accountId, attempt = generation
  if (!owner) throw new Error('请先登录')
  const result = await request('membershipOrder', { orderId })
  check(owner, attempt)
  if (!result.order?.id || !['pending', 'paid', 'closed', 'refunded'].includes(result.order.status))
    throw new Error('订单响应无效，请重试')
  if (result.membership) adopt(result)
  const pending = readPending(owner)
  if (result.order.status !== 'pending' && pending?.orderId === orderId) clearPending(owner)
  const index = membershipOrders.value.findIndex(o => o.id === orderId)
  if (index >= 0) membershipOrders.value.splice(index, 1, result.order)
  return result.order
}
export async function recoverMembershipPurchase() {
  const owner = currentUser.value?.accountId
  if (!owner || !authenticated.value) return
  const pending = readPending(owner)
  if (pending?.orderId) {
    const order = await checkMembershipOrder(pending.orderId)
    purchaseNotice.value = order.status === 'paid' ? '支付已确认，免广告权益已开通' :
      order.status === 'pending' ? '有一笔订单等待支付确认，可刷新订单或继续购买' : ''
  }
}
function loginCode(): Promise<string> {
  return new Promise((resolve, reject) => uni.login({
    provider: 'weixin',
    success: (r) => r.code ? resolve(r.code) : reject(new Error('获取支付身份失败，请重试')),
    fail: () => reject(new Error('获取支付身份失败，请重试')),
  }))
}
function invokePayment(payData: any): Promise<'submitted' | 'cancelled'> {
  return new Promise((resolve, reject) => {
    // #ifdef MP-WEIXIN
    wx.requestVirtualPayment({ ...payData,
      success: () => resolve('submitted'),
      fail: (e: any) => /cancel/i.test(e?.errMsg || '') || e?.errCode === -2 ? resolve('cancelled') :
        reject(new Error('支付结果暂未确认，请刷新订单后重试')),
    })
    // #endif
    // #ifndef MP-WEIXIN
    reject(new Error('请在微信小程序中购买'))
    // #endif
  })
}
export async function purchaseMembership() {
  if (purchaseBusy.value) return
  if (!canPurchase.value) throw new Error(purchaseUnavailableReason.value)
  const owner = currentUser.value!.accountId, attempt = generation
  purchaseBusy.value = true
  purchaseNotice.value = ''
  try {
    let pending = readPending(owner)
    if (pending?.orderId) {
      const oldOrder = await checkMembershipOrder(pending.orderId)
      check(owner, attempt)
      if (oldOrder.status === 'paid') {
        purchaseNotice.value = '上一笔支付已确认，免广告权益已开通'
        return
      }
      if (oldOrder.status === 'pending') {
        const restart = await new Promise<boolean>(resolve => uni.showModal({
          title: '上一笔订单尚未确认',
          content: '如果已经付款，请取消并刷新订单。仅在确认上一笔未付款时重新下单，避免重复购买。',
          confirmText: '重新下单', cancelText: '继续核对',
          success: r => resolve(r.confirm), fail: () => resolve(false),
        }))
        check(owner, attempt)
        if (!restart) return
      }
      pending = null
    }
    if (!pending) pending = { requestId: `member_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}` }
    savePending(owner, pending)
    const code = await loginCode()
    check(owner, attempt)
    const result = await request('membershipCreateOrder', { requestId: pending.requestId, code })
    check(owner, attempt)
    if (typeof result.orderId !== 'string') throw new Error('购买订单无效，请稍后重试')
    pending.orderId = result.orderId
    savePending(owner, pending)
    const outcome = result.payData ? await invokePayment(result.payData) : 'submitted'
    check(owner, attempt)
    purchaseNotice.value = outcome === 'cancelled' ? '已取消支付，可再次点击继续购买' : '正在确认支付结果…'
    // Only the server's verified order state can show purchase success.
    for (let retry = 0; retry < (outcome === 'cancelled' ? 1 : 4); retry++) {
      if (retry) await new Promise(resolve => setTimeout(resolve, 1500))
      check(owner, attempt)
      const order = await checkMembershipOrder(result.orderId)
      if (order.status === 'paid') {
        purchaseNotice.value = '支付已确认，免广告权益已开通'
        await loadMembershipOrders()
        return
      }
      if (order.status !== 'pending') {
        purchaseNotice.value = order.status === 'refunded' ? '订单已退款' : '订单已关闭，可重新购买'
        return
      }
    }
    if (outcome === 'cancelled') clearPending(owner)
    else purchaseNotice.value = '支付结果仍在确认，请稍后刷新订单，已付款请勿重复购买'
    await loadMembershipOrders()
  } finally {
    if (attempt === generation) purchaseBusy.value = false
  }
}
export function openMembership() { uni.navigateTo({ url: '/pages/membership/index' }) }
onSessionReset(reset)
watch(() => currentUser.value?.accountId, reset, { flush: 'sync' })
let initialized = false
export function initializeMembership() {
  if (initialized || (!MEMBERSHIP_ENABLED && !hasConfiguredAds)) return
  initialized = true
  // 在登录恢复之前订阅；暂停购买期间也要保护已有免广告权益。
  onSessionReady(() => { void Promise.resolve().then(refreshMembership) })
  onForegroundCheck((ready) => {
    if (!ready) { membershipReady.value = false; return }
    return refreshMembership()
  })
  if (authenticated.value) void refreshMembership()
}
