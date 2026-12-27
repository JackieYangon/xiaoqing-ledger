// 客户端展示的月卡条款。云端逐项比对后，按服务端商品配置生成订单。
export const VIP_PLAN = {
  plan: 'ad_free_month',
  priceCents: 990,
  durationDays: 30,
  termsVersion: 1,
} as const

export const VIP_PRICE = (VIP_PLAN.priceCents / 100).toFixed(2)
