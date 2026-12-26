# 广告接入与免广告月卡

[English](membership.en.md) · [返回 README](../README.md)

## v1.6.1 广告配置

20 个页内广告位均使用[原生模板广告](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/ad/custom-ad.html)。第 21 个场景是由微信后台管理的可选封面广告。

1. 默认 `XQ_AD_MODE=smart`，小程序不加载自主接入的页内广告。切换前先在微信后台关闭智能广告，避免两种方式叠加。
2. 在微信后台的「原生模板广告」列表中管理广告位。已有的原生模板 ID 可以保留，按下表补齐其余位置即可。在未跟踪的 `.env.local` 里设 `XQ_AD_MODE=managed`，按 [`.env.example`](../.env.example) 的顺序分别填写后台生成的 `adunit-` 开头的 ID。空位不加载，旧配置不会自动填入新位置。
3. 运行 `pnpm setup:local` 和 `pnpm build:mp-weixin`，用真机切换账本和视图核对广告位置。不要提交 `.env.local` 或生成的 `src/config/ads.local.ts`。

### 页内广告位

8 个页面各自最多展示一处广告，随内容滚动，不自动刷新。只有已登录且经服务端确认无有效免广告权益的账号才会加载。游客、权益未知或校验失败时不加载。记一笔、登录、确认电脑登录、我的资料、数据与备份、云同步、免广告月卡这 7 页不设置页内广告。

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

仅在微信后台为当前账号提供并已开启封面广告时，将 `XQ_AD_SPLASH_ENABLED` 从默认的 `false` 改为 `true`。此项仅用于启动时[查询封面广告展示状态](https://developers.weixin.qq.com/miniprogram/dev/api/ad/wx.getShowSplashAdStatus.html)，无需填写广告位 ID，也不会触发插屏。是否展示由微信决定，客户端无法强制展示或保证按会员身份屏蔽。关闭封面请在微信后台操作，并同步将本地配置改回 `false` 后重新构建。

## 免广告月卡（暂停购买）

会员入口与新购买仍暂停，已有订单和权益记录保留。配置页内广告不会恢复购买。以下为月卡规则与支付维护说明。恢复销售前需关闭平台智能广告及封面广告，核实有效会员不显示广告，并同时恢复客户端入口和服务端下单功能。

- 9.90 元购买 30 天（30 × 24 小时），单次支付，不自动扣费。
- 权益属于登录账号；同账号换手机生效，群组成员不会共享购买者权益。
- 从服务器确认发放时开始计时；续购从当前时间与原到期时间中较晚者开始延长。
- 恢复入口后，可从首页和「我的」进入同一月卡页，查看到期时间、购买记录、查询订单和联系客服。
- 支付结果以云端确认及权益发放为准；取消或网络中断后可查询订单，不因前端成功提示直接开通。
- H5 为展示预览，购买在支持虚拟支付的微信小程序中进行。苹果端须在后台开通 IAP 后启用对应配置。

## 用户和订单集合

在与 `ledger` 相同的云开发环境创建 `xq_users` 和 `xq_orders`，两者权限均设为「仅管理员可读写」。原有 `xq_books`、`xq_entries`、`xq_requests` 保留。客户端只能通过已认证云函数访问自己的会员及订单信息，不能直接改会员期限。

- `xq_users`：文档 ID 为现有 accountId，包含资料、群组关系及 `membership` 权益；是否有效由服务器时间计算。
- `xq_orders`：记录商品、金额（整数分）、订单状态、权益发放与退款关联信息；保留支付依据，防止重复发放。
- 首次访问会兼容迁移 `xq_books/profile_*` 中的旧资料；原文档保留，不改账单 owner 或 ID。若旧资料校验或迁移写入失败，不覆盖原记录。
- 同步更新 `ledger` 与 `desktop-gateway`，避免旧网关仍向旧资料文档写入。

## 服务端支付配置

以下值仅设置在云函数服务端环境变量中，不放进前端、`.env.local`、仓库或聊天消息：

| 变量 | 用途 |
| --- | --- |
| `XQ_VPAY_ENABLED` | 显式设为 `true` 才开放购买；先完成广告切换及支付配置 |
| `XQ_AD_MODE` | 服务端也设为 `managed`，确认采用可控制的广告位 |
| `XQ_VPAY_OFFER_ID` | 虚拟支付 OfferID |
| `XQ_VPAY_PRODUCT_ID` | 微信后台已发布的月卡道具 ID，价格配置为 990 分，数量为 1 |
| `XQ_VPAY_APP_KEY` | 正式环境虚拟支付 AppKey |
| `XQ_WECHAT_APP_SECRET` | 当前小程序 AppSecret，用于登录码交换及微信服务端接口 |
| `XQ_VPAY_IOS_ENABLED` | 后台完成苹果 IAP 配置后设为 `true` |
| `XQ_VPAY_NOTIFY_TOKEN` | 微信消息推送 Token |
| `XQ_VPAY_NOTIFY_AES_KEY` | 微信消息推送 EncodingAESKey |

`XQ_APP_ID` 沿用项目配置，必须与商品所属小程序一致。签名和敏感会话密钥只在服务端处理。参数缺失或开关关闭时不签发支付请求。

## 部署与消息推送

1. 创建上述两个集合，并在微信后台创建、发布价格为 9.90 元的免广告月卡道具。
2. 执行 `pnpm build:cloud`、`pnpm build:desktop-gateway`、`pnpm build:payment-notify`。部署 `ledger`、`desktop-gateway` 和 `payment-notify`，使用同一云开发环境。
3. `ledger` 保持仅云函数调用，不开放匿名 HTTP。`payment-notify` 使用独立 HTTPS 通知地址，只接收通过微信消息签名和加密校验的推送；不会把匿名事件直接当成付款成功。
4. 在微信消息推送中设置通知 URL、匹配的 Token 与 EncodingAESKey，选择 **安全模式、JSON 格式**，订阅商品发货、退款结果及投诉通知。本实现不配置可选的 iOS 退款问询事件；退款最终结果仍通过退款通知处理。
5. 上传 `ledger/config.json` 中的 `ledgerRecurring` 触发器（每 5 分钟），用于定期账单及支付补查。在相应服务端配置支付参数，核对商品、广告模式、苹果端能力。按月卡页提示测试查询订单、到账及同账号权益恢复，再开放正式购买。
6. 重新构建并上传小程序。客户端入口、服务端配置、微信后台商品和消息推送必须匹配。

`pnpm build:payment-notify` 复制需要的共用模块到通知函数目录；生成副本及本地配置不提交 Git，不应手改。购买详情、订单查询及每 5 分钟的触发器会向微信查单作为通知遗漏时的补发途径；已发放但发货确认失败的订单也会重试。建议为 `xq_orders` 创建 `owner` 升序、`type` 升序、`createdAt` 降序的列表索引，以及 `paymentSync` 升序、`queryAfter` 升序的补查索引。重复通知不能重复延长期限，退款通知会按订单回收对应权益。

退款由客服及支付渠道按实际订单处理。苹果支付的退款按 App Store 购买记录渠道申请；退款结果以渠道确认为准。不要对用户承诺所有订单均不可退款，也不要把发起退款等同于退款已完成。

## 上线核验

用正式配置进行真实设备验证：普通账号可展示广告、会员账号不展示广告，支付取消不发放、成功支付只发放一次、回到前台恢复权益、续购叠加、退款回收及账号切换隔离。实际付款和退款操作由运营者确认执行；自动化模拟测试不产生真实交易。

接口依据：[虚拟支付](https://developers.weixin.qq.com/miniprogram/dev/platform-capabilities/business-capabilities/virtual-payment)、[查单](https://developers.weixin.qq.com/miniprogram/dev/server/API/VirtualPayment/api_query_order)、[消息推送](https://developers.weixin.qq.com/miniprogram/dev/framework/server-ability/message-push.html)。
