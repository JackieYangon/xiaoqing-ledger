# 免广告月卡与广告部署

当前版本暂停会员入口、新购买和全部自定义广告；历史订单处理代码保留。以下为恢复该功能时的配置说明，恢复前必须先关闭后台智能广告。
[English](membership.en.md) · [返回 README](../README.md)

## 月卡规则

- 9.90 元购买 30 天（30 × 24 小时），单次支付，不自动扣费。
- 权益属于登录账号；同账号换手机生效，群组成员不会共享购买者权益。
- 从服务器确认发放时开始计时；续购从当前时间与原到期时间中较晚者开始延长。
- 首页和「我的」进入同一月卡页，查看到期时间、购买记录、查询订单和联系客服。
- 支付结果以云端确认及权益发放为准；取消或网络中断后可查询订单，不因前端成功提示直接开通。
- H5 为展示预览，购买在支持虚拟支付的微信小程序中进行。苹果端须在后台开通 IAP 后启用对应配置。

## 广告模式

平台的「免开发智能接入」自动插入广告，不受本仓库广告组件的会员判断控制。启用月卡购买前，先在微信后台关闭全部智能广告，并确认新版本中没有残留的智能广告；再创建自主开发接入的原生模板广告位；旧首页及我的 Banner 配置仍兼容。

在未跟踪的 `.env.local` 中配置公开广告位 ID：

```dotenv
XQ_AD_MODE=managed
XQ_AD_CUSTOM_UNIT_ID=adunit-YOURCUSTOMID
XQ_AD_INTERSTITIAL_UNIT_ID=adunit-YOURINTERSTITIALID
XQ_AD_HOME_UNIT_ID=adunit-YOURHOMEID
XQ_AD_ABOUT_UNIT_ID=adunit-YOURABOUTID
```

上方 ID 是占位符，实际 ID 使用微信生成的 `adunit-` 前缀格式。首页和「我的」底部各一个位置，至少填写一个真实广告位 ID。执行 `pnpm setup:local` 后重新构建小程序。`src/config/ads.local.ts` 为本地生成文件，不提交 Git。

`XQ_AD_MODE=smart` 是默认值：保留后台管理方式，代码广告不展示，月卡购买不可用。`managed` 模式下，登录账号完成权益校验且不是有效会员时才加载代码广告；权益未知、离线或校验失败时不加载广告，避免会员打开页面时先闪现广告。广告加载失败不影响记账。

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

`XQ_AD_INTERSTITIAL_UNIT_ID` 为插屏广告位（不同于 Banner）。首页就绪、登录权益确认且非会员时每次进程启动最多显示一次；未登录和权益未知时不弹出。可以只配置插屏广告位，Banner 留空。

`XQ_AD_CUSTOM_UNIT_ID` 为各页面共用的原生模板广告位，使用 `ad-custom`，优先于首页和我的旧 Banner 配置；请勿将原生模板 ID 填入 Banner 配置。每页内容末尾一处，会员、游客及权益未知时不展示，失败或关闭后收起。
