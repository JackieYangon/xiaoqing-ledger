import { MEMBERSHIP_ENABLED } from '@/config/features'
import { VIP_PLAN } from '@/config/membership'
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
const configuredPayment = ref(false), configuredIOS = ref(false), productMatches = ref(false)
let generation = 0, refreshTask: Promise<void> | null = null
let expiryTimer: ReturnType<typeof setTimeout> | undefined
let followUpTimer: ReturnType<typeof setTimeout> | undefined
const confirmingOrder = ref('')
const expiresAt = computed(() => membership.value.expiresAt)
export const adFree = computed(() => authenticated.value && membershipReady.value && membership.value.active)
// An unverified account must never briefly show an ad to a paying member.
export const shouldShowAds = computed(() => authenticated.value && membershipReady.value &&
  !purchaseBusy.value && !confirmingOrder.value && !adFree.value)
const systemInfo = computed(() => {
  try { return uni.getSystemInfoSync() } catch { return null }
})
export const isIOS = computed(() => systemInfo.value?.platform === 'ios')
const iosUpdateReason = computed(() => {
  if (!isIOS.value) return ''
  const os = /^iOS\s*(\d+)/i.exec(systemInfo.value?.system || '')
  if (os && Number(os[1]) < 15) return '请将系统升级至 iOS 15 或更高版本后购买'
  let version = systemInfo.value?.version || ''
  try { version = wx.getAppBaseInfo?.().version || version } catch { /* 旧版微信沿用系统信息里的微信版本。 */ }
  const parts = /^(\d+)\.(\d+)\.(\d+)/.exec(version)
  if (!parts) return ''
  const [major, minor, patch] = parts.slice(1).map(Number)
  return major < 8 || (major === 8 && minor === 0 && patch < 68) ? '请将微信升级至 8.0.68 或更高版本后购买' : ''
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
export const purchaseUnavailableReason = computed(() => {
  if (!MEMBERSHIP_ENABLED) return '会员功能暂未开放'
  if (!cloudEnabled) return '请在微信小程序中开通 VIP 月卡'
  if (!authenticated.value) return '登录后即可查看和购买 VIP 月卡'
  if (!membershipReady.value) return membershipError.value || '正在确认会员权益'
  if (!configuredPayment.value || !hasConfiguredAds) return 'VIP 月卡暂未开放购买'
  if (!productMatches.value) return '月卡商品信息已更新，请更新小程序后再购买'
  if (isIOS.value && !configuredIOS.value) return '当前暂未开放苹果端购买'
  if (iosUpdateReason.value) return iosUpdateReason.value
  if (!paymentSupported.value) return '当前微信版本不支持购买，请升级微信后重试'
  return ''
})
export const canPurchase = computed(() => !purchaseUnavailableReason.value)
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
  stopFollowUp()
  refreshTask = null
  membership.value = { active: false, expiresAt: null }
  membershipReady.value = false
  membershipError.value = ''
  configuredPayment.value = false
  configuredIOS.value = false
  productMatches.value = false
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
  configuredPayment.value = result.paymentAvailable === true
  configuredIOS.value = result.iosPaymentAvailable === true
  const product = result.product
  productMatches.value = product?.id === VIP_PLAN.plan && product.priceCents === VIP_PLAN.priceCents &&
    product.durationDays === VIP_PLAN.durationDays && product.termsVersion === VIP_PLAN.termsVersion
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
  let task!: Promise<void>
  task = (async () => {
    try {
      if (!(await ensureSession()) || refreshTask !== task) return
      check(owner, attempt)
      const result = await request('membershipStatus')
      check(owner, attempt)
      if (refreshTask === task) adopt(result)
    } catch (e) {
      if (refreshTask === task && generation === attempt && currentUser.value?.accountId === owner) {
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
  try {
    const raw = uni.getStorageSync(pendingKey(owner))
    if (!raw) return null
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (value && typeof value.requestId === 'string' && /^[a-zA-Z0-9_-]{12,100}$/.test(value.requestId) &&
        (value.orderId === undefined || (typeof value.orderId === 'string' && value.orderId))) return value
  } catch { /* 无法验证上一笔请求时保留原记录，防止重复下单。 */ }
  throw new Error('有一笔购买记录暂时无法读取，请联系客服核对后再购买')
}
function savePending(owner: string, value: PendingPurchase) {
  try { uni.setStorageSync(pendingKey(owner), JSON.stringify(value)) } catch {
    throw new Error('无法保存购买记录，请检查本机存储后重试')
  }
}
function clearPending(owner: string, orderId: string) {
  if (confirmingOrder.value === orderId) stopFollowUp()
  try {
    if (readPending(owner)?.orderId === orderId) uni.removeStorageSync(pendingKey(owner))
  } catch {
    // 订单已由服务端核实。保留未能清理的记录，下次购买前会再次核对。
  }
}
function stopFollowUp() {
  if (followUpTimer !== undefined) clearTimeout(followUpTimer)
  followUpTimer = undefined
  confirmingOrder.value = ''
}
// 微信已受理、云端还在确认时，即使离开月卡页也限次补查。仅服务端可以发放权益。
function followUpPayment(orderId: string) {
  stopFollowUp()
  confirmingOrder.value = orderId
  const delays = [15000, 45000, 240000]
  function schedule(index: number) {
    if (index === delays.length) return stopFollowUp()
    const timer = setTimeout(async () => {
      if (followUpTimer !== timer) return
      try {
        if (authenticated.value && !purchaseBusy.value) await checkMembershipOrder(orderId, true)
      } catch { /* 保留本机订单，下次补查或手动刷新。 */ }
      if (followUpTimer === timer) schedule(index + 1)
    }, delays[index])
    followUpTimer = timer
  }
  schedule(0)
}
export async function checkMembershipOrder(orderId: string, background = false): Promise<MembershipOrder> {
  const owner = currentUser.value?.accountId, attempt = generation
  if (!owner) throw new Error('请先登录')
  const result = await request('membershipOrder', { orderId })
  check(owner, attempt)
  if (result.order?.id !== orderId || !['pending', 'paid', 'closed', 'refunded'].includes(result.order.status))
    throw new Error('订单响应无效，请重试')
  if (background && (confirmingOrder.value !== orderId || purchaseBusy.value)) return result.order
  adopt(result)
  // 支付返回前发起的前台状态查询可能晚到，不能覆盖刚确认的权益。
  refreshTask = null
  if (result.order.status !== 'pending') clearPending(owner, orderId)
  if (!purchaseBusy.value) {
    purchaseNotice.value = result.order.status === 'paid' ? paidNotice() :
      result.order.status === 'pending' ? '有一笔订单等待支付确认，已付款请勿重复购买' :
      result.order.status === 'refunded' ? '订单已退款' : '订单已关闭，可重新购买'
  }
  const index = membershipOrders.value.findIndex(o => o.id === orderId)
  if (index >= 0) membershipOrders.value.splice(index, 1, result.order)
  return result.order
}
function paidNotice() {
  return adFree.value ? '支付已确认，VIP 月卡已开通，有效期内免页内广告' : '支付记录已确认，请查看当前权益有效期'
}
async function reloadOrdersAfterCheckout(owner: string, attempt: number) {
  try { await loadMembershipOrders() } catch {
    check(owner, attempt)
    // 列表查询失败不应让已确认的付款看起来失败，避免用户再次下单。
    purchaseNotice.value += '。购买记录暂时无法刷新，请稍后重试'
  }
}
export async function recoverMembershipPurchase() {
  const owner = currentUser.value?.accountId
  if (!owner || !authenticated.value) return
  purchaseNotice.value = ''
  const pending = readPending(owner)
  if (pending?.orderId) await checkMembershipOrder(pending.orderId)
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
        purchaseNotice.value = '上一笔' + paidNotice()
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
        stopFollowUp()
      }
      pending = null
    }
    if (!canPurchase.value) throw new Error(purchaseUnavailableReason.value)
    if (!pending) pending = { requestId: `member_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}` }
    savePending(owner, pending)
    const code = await loginCode()
    check(owner, attempt)
    const result = await request('membershipCreateOrder', { ...VIP_PLAN, requestId: pending.requestId, code })
    check(owner, attempt)
    if (typeof result.orderId !== 'string' || !result.orderId) throw new Error('购买订单无效，请稍后重试')
    pending.orderId = result.orderId
    savePending(owner, pending)
    const outcome = result.payData ? await invokePayment(result.payData) : 'submitted'
    check(owner, attempt)
    if (outcome === 'submitted' && result.payData) followUpPayment(result.orderId)
    purchaseNotice.value = outcome === 'cancelled' ? '已取消支付，可再次点击继续购买' : '支付结果待确认，已付款请勿重复购买'
    // 末次核对应跨过服务端 5 秒查单间隔，避免四次请求都只读到首笔待确认状态。
    for (let retry = 0; retry < (outcome === 'cancelled' ? 1 : 5); retry++) {
      if (retry) await new Promise(resolve => setTimeout(resolve, 1500))
      check(owner, attempt)
      const order = await checkMembershipOrder(result.orderId)
      check(owner, attempt)
      if (order.status === 'paid') {
        purchaseNotice.value = paidNotice()
        await reloadOrdersAfterCheckout(owner, attempt)
        return
      }
      if (order.status !== 'pending') {
        purchaseNotice.value = order.status === 'refunded' ? '订单已退款' : '订单已关闭，可重新购买'
        return
      }
    }
    if (outcome === 'cancelled') clearPending(owner, result.orderId)
    else purchaseNotice.value = '支付结果仍在确认，请稍后刷新订单，已付款请勿重复购买'
    await reloadOrdersAfterCheckout(owner, attempt)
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
  // 在登录恢复之前订阅，已有免广告权益不依赖当前能否购买。
  onSessionReady(() => { void Promise.resolve().then(refreshMembership) })
  onForegroundCheck((ready) => {
    if (!ready) { refreshTask = null; membershipReady.value = false; return }
    return refreshMembership()
  })
  if (authenticated.value) void refreshMembership()
}
