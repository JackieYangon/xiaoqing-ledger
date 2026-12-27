# VIP 月卡与广告接入

[English](membership.en.md) · [返回 README](../README.md)

## v1.7.0 VIP 月卡

在微信小程序首页或「我的」打开 **VIP 月卡**。未登录也能查看权益。选择登录后，在月卡页确认商品和价格，再通过微信完成支付。登录本身不会下单。

**每次 9.90 元，免除 30 天页内广告。打开小程序时，微信仍可能展示封面广告。**

- 单次购买，不自动续费。服务端确认付款并开通后开始计时，30 天按 30 × 24 小时计算。提前续购从原到期时间再延长 30 天，过期后重新购买从新开通时间开始计算。
- 购买账号在个人和群组账本中都享有权益。换手机后登录同一账号即可恢复，群组其他成员需各自购买。
- 月卡页可查看到期时间和购买记录。付款后若权益未到账，先刷新页面或核对对应订单，再凭订单号联系客服。支付仍在确认时请勿重复购买。
- H5 仅供预览。购买需要支持虚拟支付的微信客户端。苹果端需使用 iOS 15 或更高版本、微信 8.0.68 或更高版本及中国大陆的 App Store 账户。运营者还需在后台开通苹果内购并启用对应的服务端配置。

## 广告配置

20 个页内广告位均使用[原生模板广告](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/ad/custom-ad.html)。第 21 个场景是由微信后台管理的可选封面广告。

1. 默认 `XQ_AD_MODE=smart`，小程序不加载自主接入的页内广告。切换前先在微信后台关闭智能广告，避免两种方式叠加。
2. 在微信后台的「原生模板广告」列表中管理广告位。已有的原生模板 ID 可以保留，按下表补齐其余位置即可。在未跟踪的 `.env.local` 里设 `XQ_AD_MODE=managed`，按 [`.env.example`](../.env.example) 的顺序分别填写后台生成的 `adunit-` 开头的 ID。空位不加载，旧配置不会自动填入新位置。
3. 运行 `pnpm setup:local` 和 `pnpm build:mp-weixin`，用真机切换账本和视图核对广告位置。不要提交 `.env.local` 或生成的 `src/config/ads.local.ts`。

### 页内广告位

8 个页面各自最多展示一处广告，随内容滚动，不自动刷新。只有已登录且经服务端确认无有效免广告权益的账号才会加载。游客、权益未知或校验失败时不加载。记一笔、登录、确认电脑登录、我的资料、数据与备份、云同步、VIP 月卡这 7 页不设置页内广告。

账单的 4 个视图建议选信息流，其他 16 个视图建议选横版图文等紧凑模板。实际样式以微信后台为当前账号提供的模板为准。

| 序号 | 视图 | 建议广告位名称 | 环境变量 |
| --- | --- | --- | --- |
| 1 | 首页 · 个人账本 | 首页-个人账本-横版图文 | `XQ_AD_HOME_PERSONAL_UNIT_ID` |
| 2 | 首页 · 群组账本 | 首页-群组账本-横版图文 | `XQ_AD_HOME_GROUP_UNIT_ID` |
| 3 | 账单明细 · 按月 | 账单-按月查询-信息流 | `XQ_AD_RECORDS_MONTH_UNIT_ID` |
| 4 | 账单明细 · 自选日期 | 账单-自选日期-信息流 | `XQ_AD_RECORDS_RANGE_UNIT_ID` |
| 5 | 账单明细 · 全部 | 账单-全部记录-信息流 | `XQ_AD_RECORDS_ALL_UNIT_ID` |
| 6 | 账单 · 日历 | 账单-日历视图-信息流 | `XQ_AD_RECORDS_CALENDAR_UNIT_ID` |
| 7 | 统计 · 月支出 | 统计-月支出-横版图文 | `XQ_AD_STATS_MONTH_EXPENSE_UNIT_ID` |
| 8 | 统计 · 月收入 | 统计-月收入-横版图文 | `XQ_AD_STATS_MONTH_INCOME_UNIT_ID` |
| 9 | 统计 · 年支出 | 统计-年支出-横版图文 | `XQ_AD_STATS_YEAR_EXPENSE_UNIT_ID` |
| 10 | 统计 · 年收入 | 统计-年收入-横版图文 | `XQ_AD_STATS_YEAR_INCOME_UNIT_ID` |
| 11 | 我的 · 个人账本 | 我的-个人账本-横版图文 | `XQ_AD_ABOUT_PERSONAL_UNIT_ID` |
| 12 | 我的 · 群组账本 | 我的-群组账本-横版图文 | `XQ_AD_ABOUT_GROUP_UNIT_ID` |
| 13 | 预算 · 个人账本 | 预算-个人账本-横版图文 | `XQ_AD_BUDGET_PERSONAL_UNIT_ID` |
| 14 | 预算 · 群组账本 | 预算-群组账本-横版图文 | `XQ_AD_BUDGET_GROUP_UNIT_ID` |
| 15 | 分类 · 支出 | 分类-支出-横版图文 | `XQ_AD_CATEGORIES_EXPENSE_UNIT_ID` |
| 16 | 分类 · 收入 | 分类-收入-横版图文 | `XQ_AD_CATEGORIES_INCOME_UNIT_ID` |
| 17 | 群组与账本 · 当前为个人账本 | 群组-个人账本-横版图文 | `XQ_AD_GROUPS_PERSONAL_UNIT_ID` |
| 18 | 群组与账本 · 当前为群组账本 | 群组-群组账本-横版图文 | `XQ_AD_GROUPS_GROUP_UNIT_ID` |
| 19 | 定期记账 · 每月 | 定期记账-每月-横版图文 | `XQ_AD_RECURRING_MONTHLY_UNIT_ID` |
| 20 | 定期记账 · 每周 | 定期记账-每周-横版图文 | `XQ_AD_RECURRING_WEEKLY_UNIT_ID` |

### 第 21 个场景 · 微信封面广告

微信后台可以继续启用封面广告。开启后，将 `XQ_AD_SPLASH_ENABLED` 从默认的 `false` 改为 `true` 并重新构建。此项仅用于启动时[查询封面广告展示状态](https://developers.weixin.qq.com/miniprogram/dev/api/ad/wx.getShowSplashAdStatus.html)，无需填写广告位 ID，也不会触发插屏。是否展示由微信决定，VIP 月卡不包含封面广告。若在微信后台关闭封面广告，请同步将本地配置改回 `false` 后重新构建。

## 用户和订单集合

在与 `ledger` 相同的云开发环境中检查 `xq_users` 和 `xq_orders`，缺少时再创建。保留原有的 `xq_books`、`xq_entries`、`xq_requests`。五个集合均设为「仅管理员可读写」。

如果「数据权限」页面顶部提示权限仅对小程序端发起的请求有效，请选择 **「所有用户不可读写」**。云控制台和云函数仍可读写。小程序通过已认证的云函数查询会员和订单，不能直接修改会员期限。

- `xq_users`：文档 ID 为现有 accountId，包含资料、群组关系及 `membership` 权益；是否有效由服务器时间计算。
- `xq_orders`：记录商品、金额（整数分）、订单状态、权益发放与退款关联信息；保留支付依据，防止重复发放。
- 首次访问会兼容迁移 `xq_books/profile_*` 中的旧资料；原文档保留，不改账单 owner 或 ID。若旧资料校验或迁移写入失败，不覆盖原记录。
- 同步更新 `ledger` 与 `desktop-gateway`，避免旧网关仍向旧资料文档写入。

## 服务端支付配置

商品上架后，还需在云函数服务端配置支付参数。客户端和服务端都要设为 `XQ_AD_MODE=managed`。下表中的支付参数和密钥只放在云函数环境变量中，不写入前端、`.env.local`、仓库或聊天消息。

| 变量 | 用途 |
| --- | --- |
| `XQ_VPAY_ENABLED` | 完成广告切换及支付配置后设为 `true` 才开放购买 |
| `XQ_AD_MODE` | 服务端也设为 `managed`，确认采用可控制的广告位 |
| `XQ_VPAY_OFFER_ID` | 虚拟支付 OfferID |
| `XQ_VPAY_PRODUCT_ID` | 微信后台已发布的月卡道具 ID，价格配置为 990 分，数量为 1 |
| `XQ_VPAY_APP_KEY` | 正式环境虚拟支付 AppKey |
| `XQ_WECHAT_APP_SECRET` | 当前小程序 AppSecret，用于登录码交换及微信服务端接口 |
| `XQ_VPAY_IOS_ENABLED` | 后台完成苹果 IAP 配置后设为 `true` |
| `XQ_VPAY_NOTIFY_TOKEN` | 微信消息推送 Token |
| `XQ_VPAY_NOTIFY_AES_KEY` | 微信消息推送 EncodingAESKey |

`XQ_APP_ID` 沿用项目配置，必须与商品所属小程序一致。签名和敏感会话密钥只在服务端处理。必填参数缺失或购买开关关闭时不签发支付请求。

新订单需使用 1.7.0 的月卡条款。客户端提交的 `plan`（`ad_free_month`）、`priceCents`（990）、`durationDays`（30）及 `termsVersion`（1）须与服务端一致。`plan` 是项目内部的套餐标识，微信后台的道具 ID 单独配置在 `XQ_VPAY_PRODUCT_ID`。服务端按自己的商品配置确定收费金额和权益时长。旧客户端缺少这些字段或条款不符时不能新下单，请更新后重新确认。已有订单及已发放的权益继续有效。

## 部署与消息推送

1. 核对上述两个集合及权限。在微信后台确认已上架的 VIP 月卡道具售价为 9.90 元，商品 ID 与 `XQ_VPAY_PRODUCT_ID` 一致，商品说明明确仅免页内广告。
2. 执行 `pnpm build:cloud`、`pnpm build:desktop-gateway`、`pnpm build:payment-notify`。部署 `ledger`、`desktop-gateway` 和 `payment-notify`，使用同一云开发环境。
3. 在 `ledger` 和 `payment-notify` 的云端环境中配置支付参数。两个函数都需要 `XQ_WECHAT_APP_SECRET` 和 `XQ_VPAY_APP_KEY` 才能向微信查单。`ledger` 保持仅云函数调用，不开放匿名 HTTP。`payment-notify` 使用独立 HTTPS 通知地址，验证并解密微信发货推送后，再查单核对付款信息。
4. 在微信消息推送中设置通知 URL、匹配的 Token 与 EncodingAESKey，选择 **安全模式、JSON 格式**，订阅商品发货、退款结果及投诉通知。本实现通过退款通知处理最终退款结果，无需订阅可选的 iOS 退款问询事件。
5. 上传 `cloudfunctions/ledger/config.json` 中的 `ledgerRecurring` 触发器，每 5 分钟处理定期账单和支付补查。在云端执行日志中确认触发器正常运行。
6. 完成广告和支付配置后，启用服务端购买开关，重新构建并上传小程序。用体验版核验商品、支付通知、订单和会员权益，再发布正式版。

`pnpm build:payment-notify` 复制需要的共用模块到通知函数目录；生成副本及本地配置不提交 Git，不应手改。购买详情、订单查询及每 5 分钟的触发器会向微信查单作为通知遗漏时的补发途径；已发放但发货确认失败的订单也会重试。建议为 `xq_orders` 创建 `owner` 升序、`type` 升序、`createdAt` 降序的列表索引，以及 `paymentSync` 升序、`queryAfter` 升序的补查索引。重复通知不能重复延长期限，退款通知会按订单回收对应权益。

退款由客服及支付渠道按实际订单处理。苹果支付的退款按 App Store 购买记录渠道申请；退款结果以渠道确认为准。不要对用户承诺所有订单均不可退款，也不要把发起退款等同于退款已完成。

## 上线核验

用真机分别核验普通账号和 VIP 账号。普通账号可加载页内广告，VIP 账号在个人和群组账本中均不加载页内广告。两类账号启动时都可能看到微信封面广告。

核对支付取消后不发放权益、成功支付只发放一次、回到前台恢复权益、续购累加、过期后恢复页内广告、退款回收相应权益和账号切换隔离。实际付款和退款由运营者确认执行。自动化模拟测试不产生真实交易。

接口细节见微信开发文档中的[虚拟支付](https://developers.weixin.qq.com/miniprogram/dev/platform-capabilities/business-capabilities/virtual-payment)、[查单](https://developers.weixin.qq.com/miniprogram/dev/server/API/VirtualPayment/api_query_order)和[消息推送](https://developers.weixin.qq.com/miniprogram/dev/framework/server-ability/message-push.html)。
