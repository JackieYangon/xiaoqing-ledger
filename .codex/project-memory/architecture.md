# 架构与数据流

核对日期为 2026-12-27。以下为**代码已实现**，证据为所列源码，不表示线上部署或真机通过。核心架构最初记录于 2026-10-28。VIP 月卡沿用用户集合、订单及支付通知，账单 schema 和账号归属算法不变。

## 客户端与入口

- 小程序：Vue 3、TypeScript、uni-app；src/main.ts 和 src/App.vue 处理启动及前台恢复认证，src/pages.json 声明页面和四个底部导航。src/pages/ 包括记账、明细、预算、统计、群组、资料、定期任务、备份及桌面登录确认。
- src/styles/theme.css 由 src/App.vue 引入，统一小程序主题、卡片、表单和账单列表样式；各页面保留局部布局。
- **代码已实现，2026-12-26**：src/core/ledger.ts 的 budgetProgress 返回带符号的 remaining、真实使用率 percent 和限宽 100% 的 fillPercent。首页按预算大小保留足以区分一分支出的小数位，预算管理与桌面面板使用 fillPercent 绘制条宽。统计页 budgetUsage 复用同一计算，继续将负余额转换为超出金额。
- src/core/ledger.ts 负责整数分金额、schema 1/2 兼容、校验、分类、预算、备份合并和统计；src/core/insights.ts 负责两端筛选、排序、预算复制草稿、同进度统计，以及供小程序使用的 budgetUsage 月度预算用量及 monthlyCashflow 年度逐月收支；MonthlyCashflowChart.vue 以原生视图绘制收入/支出折线和结余柱，空月断线、未来月份隐藏。budgetUsage 返回月度分组和限额、支出、剩余、超出、真实百分比及条形宽度，不修改输入数据。
- src/services/ledger.ts 维护当前账号/账本状态、读写及切换；src/core/cloud-client.ts 处理 revision 分页、幂等请求、待确认写入及恢复。待确认存储键按环境、账号、群组隔离，退出不直接删除未确认写入。
- src/services/guest-ledger.ts 用内存适配器构造示例账本，不访问旧数据，不随登录迁入正式账本。H5 为游客体验，条件编译禁用云端账号登录。
- 桌面：desktop/ui/main.js 加载 App.vue，界面复用共同核心；desktop/main.cjs 创建 Electron 窗口及 HTTPS 请求，preload.cjs 仅暴露受限 IPC。启用 contextIsolation/sandbox，关闭 nodeIntegration，限制新窗口和导航。会话凭据在界面内存，待确认请求使用 localStorage。

## 认证和正式账本

1. 小程序主动登录经 src/services/cloud-transport.ts 调用 ledger；handler.js 校验可信上下文 APPID/OPENID 并计算账号归属，不信任客户端指定的 owner。
2. 服务端建立最长 24 小时会话，仅存凭据散列；业务操作再次校验账号和会话。auth.ts 专用本地登录记录只含凭据、账号和到期时间；冷启动/前台验证，过期续期须保持同一账号。网络失败隐藏账号数据并保留登录记录，身份变化清除原账号状态。
3. 桌面生成随机凭据，只发送散列申请二维码；二维码含公开 scene。已登录的小程序用户核对六位数字并确认，desktop-auth.js 事务创建该用户的 desktop_session。配对有效期 2 分钟，会话 24 小时，取消、过期及重复确认受校验。
4. cloudfunctions/desktop-gateway/index.js 只接收限定 POST 操作，验证桌面会话后交给共享 handler，访问同一账号及群组账本。网关是独立 HTTP 入口，原 ledger 不能暴露为匿名 HTTP。

证据：src/services/auth.ts、src/services/cloud-transport.ts、desktop/main.cjs、desktop/preload.cjs、desktop/ui/App.vue，以及云端入口、handler、desktop-auth 模块。

## 云端与数据安全

- xq_users 保存用户资料、群组关系及会员权益（旧 xq_books/profile_ 兼容迁移并保留）；xq_orders 保存购买、发放及退款记录；xq_books 保存账本设置、群组及定期规则；xq_entries 保存账单；xq_requests 保存会话、幂等回执、邀请、配对和 cycle_ 周期标记。集合管理员权限是部署要求，不由本地代码检查推定线上已满足。
- 群组成员资格在读取及事务内重新验证；群主管理预算、分类和导入，普通成员只修改/删除自己的普通账单；管理员可编辑他人账单且保留原作者。管理员由创建者及 admins 列表确定，旧群组无 admins 时创建者仍为管理员；身份调整在事务内校验，退出清除管理员资格。自动定期账单允许关联同项目的手动记录更新，保留这一例外语义。
- 写入用请求指纹和回执去重，校验账本 revision 和记录 version；事务同时更新账单、计数及设置。不确定结果保留待确认请求，冲突需刷新后再确认。
- features.js 按北京时间计算周/月周期，cycleId(scope, ruleId, period) 保证关联唯一；每次调度最多处理 20 个到期规则。全局任务入口只接受可信 SOURCE=wx_trigger 且匹配 timer 名称的请求。

证据：cloudfunctions/ledger/handler.js、features.js、index.js、src/core/cloud-client.ts 及 cloud/features/desktop-auth 测试。

## 配置与生成链

- 应用版本唯一来源为根 package.json.version。src/config/version.ts 用于界面，scripts/prepare-local-config.cjs 生成 manifest 版本名称及数字代码。2026-12-27 核对 1.7.1 对应数字代码 10701。云函数子包版本是独立元数据。
- 三个函数各自安装 wx-server-sdk。为兼容 Node.js 16，函数 package.json 同时声明顶层 sax 1.8.1 和 npm overrides，避免 xml2js 的宽版本范围引入 sax 2.x。仅更新根目录或本机 pnpm 锁文件无法约束云端 npm 的独立安装。
- 配置脚本接受 --mp-mode dev|build 和 --require-cloud。开发/生产命令传入对应模式；不指定模式时保留已知 dist/dev/mp-weixin/ 或 dist/build/mp-weixin/，否则取模板默认值。
- AppID 优先级为进程 XQ_APP_ID、.env.local 中 XQ_APP_ID、本地项目既有 AppID；显式空值选择游客模式，touristappid 视为无正式 AppID。XQ_CLOUD_ENV 来自进程环境或 .env.local，单有 AppID 不会自动得到云环境。
- 模板为 src/manifest.template.json 和 project.config.template.json。生成的 src/manifest.json、project.config.json、src/config/cloud.local.ts、cloudfunctions/ledger/local-config.json 均忽略提交。所有输入校验后才写入，内容不变则不重写；普通预览构建允许空部署配置。
- 上传准备（含 --prepare-only）先执行 --mp-mode build --require-cloud；缺 AppID 或云环境则在配置写入、构建及上传目录创建前失败。每次上传重新生产构建、检查质量，并复制可读字节到新的 work/wechat-release/ 项目，设置 miniprogramRoot=miniprogram/。上传成功须同时有 CLI 成功状态和新回执；prepare-only 不上传。
- scripts/build-cloud.cjs 将 src/core/ledger.ts 转译为已跟踪的 cloudfunctions/ledger/core.cjs，不直接修改生成副本。build:cloud 先生成配置，test 先生成共同核心。
- scripts/build-desktop-gateway.cjs 生成配置及核心，再把 handler、features、core、desktop-auth、local-config 平铺复制至网关根目录；这些副本被忽略，不恢复嵌套 ledger 目录。二维码模式优先级为云端环境变量、生成配置、release。
- scripts/prepare-desktop.cjs 从 XQ_DESKTOP_API_URL 生成 desktop/config.local.json，只允许无嵌入凭据的 HTTPS 地址。XQ_WECHAT_APP_SECRET 只能在云函数服务端配置。
- dist/、release/、work/、node_modules/ 和本地部署配置被忽略；outputs/ 已跟踪，不作为默认私人工作目录。桌面附件通过发布资产交付，不加入源码提交。

证据：package scripts、.env.example、.gitignore、配置/构建/上传脚本及回归测试。实际测试和发布情况见 status.md，发布步骤见 workflows.md。

## VIP 月卡（2026-12-27）

- **代码已实现**：小程序首页和「我的」共享 MembershipCard。会员页提供 990 分 30 天单次购买、订单查询与售后入口。src/config/membership.ts 声明界面展示的方案，ledger 校验方案、价格、期限和条款版本，按服务端配置生成订单。src/services/membership.ts 隔离账号，在服务器确认后刷新权益，防止较早的状态查询覆盖支付结果，按服务器时间复核到期并恢复待确认购买。
- **代码已实现**：支付提交后若短时轮询未确认，客户端在接下来 5 分钟内最多再补查 3 次，确认后刷新所有页面的广告状态，换账号停止补查。本机待核对记录不能发放权益。
- **代码已实现**：payment.js 负责微信登录码交换、服务端签名、查单和发货确认。membership.js 通过事务处理 xq_users 权益、xq_orders 和 xq_requests 幂等回执。发货通知校验后与查单结果核对，用微信内部单号去重。旧订单曾保存渠道商户单号，退款时查单验证两个编号的对应关系。用户资料公开接口保留字段白名单，不暴露会员或订单。
- **代码已实现**：独立payment-notify安全模式JSON通知接口校验签名、AES解密及AppID；ledger保留非匿名云调用。ledgerRecurring每5分钟兼顾支付补查与发货确认重试。
- **配置边界**：后台智能广告不由组件控制。XQ_AD_MODE默认smart，不展示代码广告且禁止月卡购买；关闭全部智能广告后配置managed及广告ID，通过真实设备确认免广告，再启用服务端XQ_VPAY_ENABLED。密钥仅服务端环境变量；具体配置见docs/membership.md。

- **代码已实现，2026-12-26**：src/config/ads.ts 从本地生成的 AD_PLACEMENTS 读取 20 个原生模板位置，旧共用 ID 不自动复用。8 页通过 LedgerAd 统一使用微信 ad-custom 组件，仅在 managed 模式、位置已配置、登录且确认无有效权益时挂载。快速切换只加载最后的视图，失败保留加载回调，关闭后不立即补位。
- **代码已实现，2026-12-26**：启用 XQ_AD_SPLASH_ENABLED 后，src/services/splash-ad.ts 在微信基础库 3.7.8 及以上启动时查询封面状态。等待期间最多延后页内广告 5 秒，不影响登录或记账。平台封面不由本地会员判断控制。

- **代码已实现，2026-12-05**：会员公共request显式传当前accountId；authenticatedCall负责token与返回账号验证，ledger验证accountId与可信owner一致。测试模拟认证层时保留会员分支这一输入约束，避免把缺字段的请求误判为有效。

## 启动插屏与公告移除（2026-12-27）

- src/config/features.ts 开启 VIP 月卡入口，旧启动插屏仍关闭。App 在启动恢复登录之前订阅权益校验。页内免广告由账号权益控制，微信封面广告独立保留。
- src/App.vue 保留启动认证和前台会话恢复，src/main.ts 不再注入全局页面就绪回调。ledger 不再提供公告查询，也不访问原公告集合。scripts/build-desktop-gateway.cjs 在构建时清理上版生成的 announcements.js，payment-notify 不受影响。
