<p align="center"><img src="src/static/avatar.png" width="88" height="88" alt="小青账本标志" /></p>
<h1 align="center">小青账本</h1>
<p align="center"><b>把日子，记清楚。</b><br />基于 uni-app、Vue 3 和 TypeScript 的微信记账小程序。</p>
<p align="center"><b>简体中文</b> · <a href="README.en.md">English</a></p>
<p align="center">
  <a href="#v171"><img src="https://img.shields.io/badge/version-1.7.1-237859?style=flat-square" alt="版本 1.7.1" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT" /></a>
  <a href="https://developers.weixin.qq.com/miniprogram/dev/framework/"><img src="https://img.shields.io/badge/WeChat-Mini_Program-07C160?style=flat-square&amp;logo=wechat&amp;logoColor=white" alt="WeChat" /></a>
  <a href="https://uniapp.dcloud.net.cn/"><img src="https://img.shields.io/badge/framework-uni--app-2B9939?style=flat-square" alt="uni-app" /></a>
  <a href="https://vuejs.org/"><img src="https://img.shields.io/badge/Vue-3-4FC08D?style=flat-square&amp;logo=vuedotjs&amp;logoColor=white" alt="Vue 3" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white" alt="TypeScript" /></a>
</p>
<p align="center"><a href="#screenshots">界面预览</a> · <a href="#demo">操作演示</a> · <a href="#主要功能">功能介绍</a> · <a href="#启动">快速开始</a> · <a href="#微信云开发">云端部署</a></p>
<p align="center">版本 1.7.1 · VIP 月卡 · 月度预算 · 群组管理员</p>

<a name="screenshots"></a>
<h2 align="center">界面预览</h2>
<p align="center">1.0.5 示例账本的 H5 手机尺寸截图。</p>
<table align="center" width="100%">
  <tr>
    <td width="33%" align="center" valign="top"><h3>收支首页</h3><img src="docs/images/v1.0.5-home.png" width="220" alt="1.0.5 H5 首页示例账本预览" /><p>本月收支、预算与最近账单。</p></td>
    <td width="33%" align="center" valign="top"><h3>账单明细</h3><img src="docs/images/v1.0.5-records.png" width="220" alt="1.0.5 H5 账单明细预览" /><p>筛选、搜索与日历查看。</p></td>
    <td width="33%" align="center" valign="top"><h3>预算使用</h3><img src="docs/images/v1.0.5-budgets.png" width="220" alt="1.0.5 H5 统计页预算横条预览" /><p>每项预算的已用、剩余与超支。</p></td>
  </tr>
</table>

<a name="demo"></a>
<h2 align="center">点选一天，每月自动记录。</h2>
<table align="center" width="100%">
  <tr>
    <td width="36%" align="center" valign="middle"><img src="docs/images/recurring-selection.gif" width="260" alt="此前版本点选每月记账日期演示" /><br /><sub>此前版本的每月日期选择演示</sub></td>
    <td width="64%" valign="top">
<h3>三步设置定期记账</h3>
<ol><li><b>选择周期</b><br />支持每月或每周，适用于房租、订阅等固定支出。</li><li><b>点选日期</b><br />在 1–31 日网格中直接选择；短月份自动按月底执行。</li><li><b>填写金额与分类</b><br />创建项目并部署触发器后，云端每 5 分钟检查到期任务。</li></ol>
<h3>同一周期，只记一笔</h3>
<ul><li>手动记账关联定期项目，避免自动重复记录。</li><li>支持暂停和删除任务，保留历史账单。</li><li>定期记账仅生成账单，不发起真实扣款。</li></ul>
<p><b>日常记账也齐全</b><br />个人与群组账本切换、群组共享预算、收支趋势统计，以及 JSON / CSV 数据导出。</p>
<p><a href="#启动">部署自己的小青账本 →</a></p>
    </td>
  </tr>
</table>
界面为简体中文；[英文 README](README.en.md) 提供英文使用与部署说明。

---

**最新 Windows 下载：1.0.5。** [下载 Windows x64 安装包、使用说明和 SHA-256 校验文件](https://github.com/JackieYangon/xiaoqing-ledger/releases/tag/v1.0.5)，或查看[发布说明](docs/releases/v1.0.5.md)。安装包未签名；使用小程序体验版时需要体验成员权限。

<a name="v171"></a>
## 1.7.1

- 修复 Node.js 16 云函数重新安装依赖后可能无法启动的问题。升级时对已使用的 `ledger`、`payment-notify` 和 `desktop-gateway` 分别选择「上传并部署：云端安装依赖」，让新的依赖版本生效。保留原有环境变量和触发器。

<a name="v170"></a>
## 1.7.0

- 在小程序首页或「我的」打开 **VIP 月卡**。游客可以先查看权益，主动登录后在月卡页确认购买。每次 9.90 元，开通后生效 30 天，提前续购可累加 30 天，到期不自动扣费。
- **月卡仅免页内广告。** 同一账号在个人和群组账本中均可享受。打开小程序时，微信仍可能展示封面广告。月卡页可查看到期时间、购买记录并核对付款结果。
- 上架商品后，还需完成服务端支付配置、云函数部署、通知和触发器设置。详见[VIP 月卡与广告接入](docs/membership.md)。

<a name="v161"></a>
## 1.6.1

- 8 个页面按视图切换 20 个原生模板广告位，每页最多显示一处，随内容滚动，不自动刷新。另有 1 个由微信后台管理的可选封面广告场景。
- 此版本暂停了会员入口和新购买。自主接入的页内广告仅对已登录且确认无有效免广告权益的账号展示。切换方式与各位置的配置见[广告接入与月卡说明](docs/membership.md)。

<a name="v152"></a>
## 1.5.2

- 超出月度预算后，首页继续显示实际使用率和负数余额。例如预算 1000 元、支出 1250 元时，已用 125%，剩余 -250.00 元。
- 此版本暂停了会员入口、新购买、自定义插屏及页面广告，保留已有订单和权益记录。

<a name="v141"></a>
## 1.4.1

修复会员请求缺少账号标识导致权益查询、订单查询及购买被误判为登录失效的问题。

此版本曾在页面底部接入原生模板广告，并加入首页启动插屏。

<a name="v120"></a>
## 1.2.0 更新

- 此版本在首页与「我的」加入了免广告月卡入口。月卡每 30 天 9.90 元，单次购买、不自动续费，续购从当前时间与原到期时间中较晚者起延长。
- 月卡页展示个人权益有效期、购买记录与订单状态，支持付款后重新查询确认；同一账号换手机可恢复权益，群组成员各自购买。
- 用户资料及会员权益独立存入 `xq_users`，购买记录存入 `xq_orders`；旧资料兼容迁移，原账号和账单关联保留。
- 此版本支持代码控制的广告位，会员有效期内不加载这些广告。配置方法见[VIP 月卡与广告部署](docs/membership.md)。
- 群组创建者默认为管理员，可编辑其他成员账单并调整其他人的管理员或成员身份。

<a name="v105"></a>
## 1.0.5 更新

- 小程序统一青绿色主题、卡片、间距和数字层级，调整首页、账单、统计及「我的」页面。
- 移除小程序页面中的静态说明文字，保留操作名称、必要的状态、校验及确认提示。
- 预算使用以单张卡片展示，通过下拉选择总预算或分类预算，查看已用、剩余或超支金额及真实百分比。
- 年度收支组合图用双折线展示每月收入、支出，用柱状图展示结余；空月份保留标签并断开折线，未来月份隐藏，负结余位于零轴下方。
- 年度预算按月展示已有的限额，不合并成年度预算。当前月统计截至今天，未来月显示未开始；可从已开始月份的预算项进入对应支出明细。

配置问题见[根目录找不到 app.json](#提示根目录找不到-appjson)与[登录问题排查](#登录问题排查)。

## 主要功能

- **先体验后登录**：首次打开进入首页示例账本，可试记、筛选账单、查看统计、设置预算及管理分类；登录由用户主动选择。体验修改仅保存在内存、本次打开期间有效，不会读取旧版账单或迁入正式账本。
- **跨端筛选、预算与统计**：小程序和电脑端共用日期及金额范围筛选、预算复用和同进度统计逻辑；电脑端补齐收支日历、分类预算、月度/年度统计及复制账单。预算复制仅填入草稿，后台同步发现其他设备更新时阻止旧草稿覆盖。
- **可选资料**：登录后可在「我的」进入资料页，主动选择头像、填写昵称并确认保存；两项均可留空，不影响记账功能，也不要求手机号。账号归属由服务端身份决定，昵称不能用来切换或冒用账号。资料保存后，新账单记录当时的记账人资料。
- **账本切换**：「我的 → 切换账本」选择个人或已加入群组。首页、账单、统计和预算都随账本切换，记账页显示当前账本。个人记录不会自动共享；旧本地迁移仅允许迁入个人账本。
- **群组**：「我的 → 群组与账本」创建或加入。群主生成有效期 7 天的邀请，可用微信分享卡片或 16 位邀请码加入；重新生成会使旧邀请失效。成员能看群组账单和记账人，普通成员只能修改/删除自己的记录；创建者默认为管理员，管理员可编辑其他成员账单并设置其他人的管理员或成员身份，编辑保留原记账人。创建者保留管理员身份，删除他人账单不开放；群主管理共享预算、分类及批量导入。成员退出后失去访问权，历史记录保留。群主暂不能退出；没有账单、定期项目和其他成员时可删除空群组。每个群组最多 20 名成员，每个账号最多加入 20 个群组。
- **定期记账**：每个账本最多 50 个项目，支持每周与每月。每月 29–31 日遇短月份按月底执行，使用北京时间；从创建当日或下一次到期日开始，不追溯创建前的月份。定时任务每 5 分钟检查到期项目，生成账单而非真实扣款；「立即校验到期项目」可补偿处理已到期项目。
- **周期去重**：手动保存时显式关联定期项目，以「账本 + 项目 + 周期」保证唯一。手动先记则自动跳过；自动先生成则手动更新同一记录。普通未关联账单不会仅凭金额/分类被合并。删除关联账单保留周期标记，避免自动恢复；暂停再开启不补记暂停期间。群组定期项目为群组共用，创建者退出后自动暂停。
- **导航图标**：首页、账单、统计、我的均提供普通与选中两套图标。

## 功能

- **快速记账**：分类选择、金额加减计算（如 `18.5+6-2`）、自定义数字键盘、常用备注建议、保存并再记、复制历史账单再记一笔。
- **收支明细**：按月、自定义日期区间或全部日期查询，组合收支类型、分类、关键词及金额范围筛选；关键词涵盖分类、备注和记账人，历史分类仍可选择。支持日期或金额升降序、筛选结果 CSV 导出；日历显示每日收支，选中日期可补记。
- **预算管理**：每月独立总预算及分类限额，剩余预算、进度和超支提示；沿用上月总额及分类预算、将分类合计填入总预算。快捷操作仅修改草稿，点击保存后才同步；复制保留历史分类。当前月按含今天的剩余天数计算每日可用额度，未来月按整月计算，过去月份不再提示每日可用。空金额表示不设限，分类限额不自动分摊总预算。
- **统计**：月度/年度收支、结余、结余率、日均支出、无支出记录天数及每日/每月趋势。小程序展示各月总预算、分类预算的横向使用进度，并支持查看对应支出明细；电脑端仍保留分类排行及前五笔大额记录。当前周期仅统计截至今天的账单，与上期对应日期比较；短月份按月底截断，历史周期按完整周期比较。结余率为结余占收入的比例，无收入时不计算；无支出记录不代表实际未消费。
- **分类管理**：所有分类统一管理，可重命名和删除，每种收支类型最多 50 个。历史账单和已有分类预算保留原名；重命名同步更新定期任务，删除会暂停引用该分类的任务。
- **备份恢复**：完整 JSON 复制、校验预览、确认合并；兼容 v0.1 备份，重复导入不会重复入账，相同 ID 保留当前账本版本。已有月份预算、隐私设置不覆盖。
- **CSV 导出**：复制全部或指定月份账单的 CSV 文本，保存为 UTF-8 `.csv` 后可用 Excel 打开；不支持用 CSV 恢复。
- **首页金额隐藏**：隐藏首页总额、预算金额和最近账单金额，并记住开关；其他页面仍可查看明细。

## 启动

需要 Node.js 20+ 和 pnpm。使用 `pnpm-lock.yaml` 锁定依赖。

```powershell
pnpm install --frozen-lockfile
if (!(Test-Path -LiteralPath .env.local)) { Copy-Item .env.example .env.local }
# 在 .env.local 填入自己的 XQ_APP_ID 和 XQ_CLOUD_ENV
pnpm setup:local
pnpm dev:mp-weixin
```

等待编译完成后，在微信开发者工具导入**项目根目录**。`project.config.json` 中 `miniprogramRoot` 指向 `dist/dev/mp-weixin/`；开发期间保持编译终端运行。

在本地、未跟踪的 `.env.local` 中填写自己的 `XQ_APP_ID` 和 `XQ_CLOUD_ENV`，也可通过本机进程环境变量提供。不要把实际部署值写入提交、发布说明或公开截图，也不要把 AppSecret 放入前端配置。共享设置修改 `src/manifest.template.json` 和 `project.config.template.json`；修改 manifest 设置后需重新启动开发构建。生成的 `project.config.json`、`src/manifest.json`、`src/config/cloud.local.ts` 和 `cloudfunctions/ledger/local-config.json` 均不提交 Git。

应用版本统一来自 `package.json` 的 `version`：「我的」显示、生成的 manifest 和桌面安装包均使用该值。更新版本后需重新构建并上传小程序，已有开发目录和手机体验包不会因修改版本文件而自动更新。

Windows 也可使用快捷脚本；它优先使用 PATH 中的 pnpm，再尝试本机 Codex 自带的 pnpm，不改系统环境变量：

```powershell
.\dev.ps1
.\dev.ps1 -Target h5
```

H5 预览可用 `pnpm dev:h5`，地址以终端显示为准。

## 检查与构建

```powershell
pnpm test
pnpm type-check
pnpm build:mp-weixin
pnpm build:h5
```

生产产物在 `dist/build/mp-weixin`，构建命令会将根目录配置中的 `miniprogramRoot` 切换到该目录，完成后可直接导入项目根目录编译和预览。再次运行 `pnpm dev:mp-weixin` 会切回 `dist/dev/mp-weixin/`；`setup:local`、类型检查等命令保留当前选择。H5 产物在 `dist/build/h5`。不要直接修改 dist 文件。

小程序构建会检查主包小于 1,500,000 字节、启用 `requiredComponents` 按需注入、单个图片或音频资源不超过 200,000 字节；最终上传结果仍以开发者工具检查为准。

### 提示根目录找不到 app.json

小青账本的 `app.json` 由构建命令生成，源码根目录中没有这个文件。首次下载源码后，或本地项目配置缺少 `miniprogramRoot` 时，在含有 `package.json` 的项目根目录执行：

```powershell
pnpm install --frozen-lockfile
pnpm build:mp-weixin
```

等待构建成功，确认 `dist/build/mp-weixin/app.json` 已生成，再重新打开开发者工具中的项目并编译。根目录的 `project.config.json` 应包含 `"miniprogramRoot": "dist/build/mp-weixin/"` 和 `"cloudfunctionRoot": "cloudfunctions/"`。只执行 `setup:local` 会修复配置，不会生成小程序产物；不要手工创建空的 `app.json`。

没有提供 `XQ_APP_ID` 时，配置脚本保留本地项目中已填写的 AppID；优先级为进程环境变量、`.env.local`、已有 AppID。显式空 AppID 值会切换为游客模式。正式账号和云同步仍需要配置自己的云环境并完成部署。

### 登录问题排查

如果登录提示未配置云环境，先确认本地 `.env.local` 中的 `XQ_APP_ID` 和 `XQ_CLOUD_ENV` 正确，所选环境中已有部署的 `ledger` 云函数。保留 AppID 不会自动补齐云环境；修改 `.env.local` 也不会更新已经编译的代码。

1. 核对两项本地配置及可能覆盖它们的进程环境变量。实际部署标识只保存在本地配置中，不要粘贴到公开问题或发布说明。
2. 如有开发编译进程，先停止，再在含 `package.json` 的目录运行 `pnpm build:mp-weixin`。持续开发时则重新启动 `pnpm dev:mp-weixin`，等待编译完成。
3. 在开发者工具重新打开仓库根目录并编译。确认 `miniprogramRoot` 指向刚生成的目录：生产构建为 `dist/build/mp-weixin/`，开发构建为 `dist/dev/mp-weixin/`。
4. 若重新构建后仍出现原来的云环境缺失提示，在开发者工具中**仅清理编译缓存**，再编译并尝试登录。旧编译缓存可能仍保留云环境为空的代码包。保留应用存储和用户数据，不要用「清除全部数据」处理这个构建问题。
5. 若仍无法登录，查看当前错误及对应云环境中的 `ledger` 函数日志，核对项目 AppID 与已部署函数配置是否匹配。H5 仅支持游客浏览，不能用来验证账号登录。

编译缓存与小程序本地存储不同。本地存储可能含未迁移的旧账单、待确认请求和登录记录，排查过程中应保留。

### 上传小程序体验版

使用已登录的微信开发者工具，填写本机 CLI 的实际路径：

```powershell
pnpm upload:mp-weixin --cli "C:\YOUR_PATH\cli.bat"
# 仅重新构建并准备上传项目，不执行上传
pnpm upload:mp-weixin --prepare-only
```

上传命令每次重新生产构建、检查包体质量，并在 `work/wechat-release/` 下创建独立项目，将 `dist/build/mp-weixin` 复制到项目内的 `miniprogram/`。上传版本取自 `package.json`，成功状态需同时通过 CLI 结果与本次新回执校验；不会直接上传根项目指向的旧开发产物。也可通过环境变量 `XQ_WECHAT_CLI` 设置 CLI 路径。

上传及 `--prepare-only` 均会在构建发布项目前校验 AppID 和云环境；请先填写自己的本地部署值。也可运行 `node scripts/prepare-local-config.cjs --mp-mode build --require-cloud` 显式检查配置。普通开发和构建命令仍允许在未配置云环境时预览游客体验。

上传后在小程序管理后台确认版本号，并将对应开发版本设为体验版；重新打开手机体验版，在「我的」核对当前版本。GitHub Release 与微信体验版是两个发布入口，需分别更新。`work/` 中的上传项目和回执不提交到 Git。

### 快速复查包体质量

已有构建产物时，可以单独检查主包大小、组件按需注入和图片／音频资源上限，无需重新构建：

```powershell
pnpm check:mp-quality
# 检查当前开发预览包
node scripts/check-mp-quality.cjs dist/dev/mp-weixin
```

检查失败会返回非零退出码，便于接入 CI。修改源码或配置后应先重新构建，避免误查旧产物；上传结果仍以微信开发者工具的检查为准。

## 浏览体验、登录与用户归属

首次打开且未登录时进入首页，直接浏览示例账本，可体验记账、账单筛选、统计、预算和分类管理。首次游客浏览不会自动请求登录或资料授权；需要正式账本、云同步、群组、定期记账或备份恢复时，由用户主动选择登录。登录页也可返回继续浏览。曾主动登录后，再次打开会验证并恢复同一账号的登录状态。

体验账本仅保存在内存，本次打开期间有效，不读取旧版本地账单或账号缓存，也不会随登录迁入正式账本。登录后切换到当前账号的正式账本；不要求手机号，头像和昵称均为选填。登录使用云函数可信 OPENID/APPID，正式账单归属由服务端计算，客户端不能指定他人的账本。

主动登录成功后，专用本地登录记录保存会话凭证、账号标识及到期时间，不包含账单和个人资料。单次服务端会话最长有效 24 小时；再次打开或回到前台会验证身份，过期时自动续期，并确认仍是已登录的同一账号，无需反复点击登录。网络失败时保留登录记录、隐藏账号账单并提供重新连接，不会因临时断网要求重新登录。

主动退出会移除本机登录记录、清空内存中的账号数据和筛选状态，并回到游客体验；其他设备的会话与云端记录保留。删除小程序本地存储也会移除登录记录，这与清理开发者工具的编译缓存不同。检测到账号身份变化时，清除原账号登录状态和内存数据，等待用户自主登录，不展示或迁移另一账号的数据。登录记录读取或保存失败会显示提示，不修改原有账单。

登录会话与幂等回执共用 `xq_requests` 集合，session_ 前缀文档存储归属和到期时间，不存储原始凭证。所有云端账本接口必须同时满足可信账号身份和有效会话校验。请求中的 owner、accountId 不能替代服务端身份。待确认写入仍按环境和账号隔离，退出不删除，重新登录后可恢复确认。已有账单的 owner 算法不变，无需再次迁移云端记录。

## 微信云开发

小程序连接环境 `YOUR_CLOUD_ENV`，通过 `ledger` 云函数访问数据库。身份由云函数运行上下文的 OPENID 和 APPID 确定，客户端不能指定他人的账本。账单、预算、分类及金额隐藏设置同步到当前微信账号。

部署步骤：

1. 在云开发中创建 `xq_books`、`xq_entries`、`xq_requests`、`xq_users`、`xq_orders` 五个集合，权限均设为「仅管理员可读写」。客户端禁止直接读写集合，仅通过云函数访问。
2. 执行 `pnpm build:cloud`，生成云函数共用的数据校验代码。
3. 在开发者工具右键 `cloudfunctions/ledger`，选择「上传并部署：云端安装依赖」，目标环境选择上述 ID。
4. 将 `ledger` 超时设为 **20 秒**，确认状态为 Active。
5. 编译小程序，在「我的 → 云同步」确认连接成功。换手机后使用同一个微信账号打开同一个小程序，即可加载该账号账本。

查询使用 `xq_entries` 的 owner 条件与 _id 升序分页。数据量增长或控制台提示缺少索引时，为此集合建立 owner 升序、_id 升序的复合索引。

更换环境或 AppID 请修改未跟踪的 `.env.local` 并运行 `pnpm setup:local`，重新构建并部署云函数。普通账本无需填写 AppSecret；启用虚拟支付时仅在云函数环境中配置，详见[月卡部署说明](docs/membership.md)。

## 定时触发器部署

`cloudfunctions/ledger/config.json` 包含名为 `ledgerRecurring` 的 timer 配置，cron 为 `0 */5 * * * * *`。上传云函数代码之后，还需在微信开发者工具右键 **`cloudfunctions/ledger/config.json` → 上传触发器**（部分版本在 ledger 文件夹菜单中）。在云开发控制台确认触发器存在且有执行日志，才能保证小程序关闭时自动生成账单。入口严格校验微信注入的 SOURCE 为 wx_trigger，普通客户端无法伪造定时器事件执行全局任务；不要将该函数配置为匿名 HTTP 接口。

任务每次最多处理 20 个到期项目，事务成功后推进 nextDate，积压任务在后续触发继续处理。并发任务和客户端手动补记使用相同的周期标记，写入与预算相关计数保持原子性。大量项目时应监控执行时间、失败日志和积压，并相应扩大处理能力。

业务数据的五个集合均仅管理员可读写：xq_books 保存账本、group_ 群组和 rule_ 定期项目；xq_users 保存用户资料与会员权益，兼容迁移并保留 xq_books 中的旧 profile_ 记录；xq_orders 保存购买及权益发放记录；xq_entries 保存账单；xq_requests 保存会话、幂等回执、invite_ 邀请和 cycle_ 周期标记。不能随意删除 cycle_ 文档，否则会破坏去重语义。定期查询建议为 xq_books 建立 type、active、nextDate 升序复合索引；按账本校验可再增加 scope 字段。现有个人账本 ID 不变，旧账单保持可读。

头像由客户端压缩后交给已登录云函数上传，仅接受 PNG/JPEG、最大约 200KB；存储路径由服务端按账号生成，返回受限时效的预览地址。更换头像保留旧文件以支持历史账单，不要批量删除 avatars 目录。资料与头像目前不包含自动内容审核，公开发布前应结合使用范围配置必要的审核流程。

## 数据与升级

小青账本小程序与网页 H5 均支持游客浏览和示例账本体验，体验数据仅在本次打开期间保留，不会导入正式账本。正式账本以登录后的云端数据为准；网页 H5 不支持账号登录或云端账本访问。电脑端提供 Windows 安装程序，扫码登录依赖单独部署并配置的 HTTPS 网关。

旧版数据仍保留在 `xiaoqing.ledger.v1`，支持 schema 1/2。在「我的 → 云同步」先复制旧本地备份，再确认「迁移」到当前微信账号。迁移不会自动执行，也不会删除原本地数据。换手机前必须确认旧记录已经迁移并显示同步成功。

云端导入每批最多 20 笔，相同 ID 跳过，已有预算和隐私设置保留；中断可能已完成部分批次，重新导入会去重。网络不确定时保留待确认请求，恢复连接后用同一请求 ID 确认结果，防止重复入账。并发修改发生冲突时要求同步后重新确认，不覆盖另一台设备的修改。正式账本当前不支持离线新增账单。

金额按整数分保存。JSON 导出包含当前账本的账单、分类与预算，不含群组成员、邀请、定期规则或个人资料配置。跨账本导入将记账人归为当前导入用户，清除定期项目关联，避免冒用他人身份。JSON 备份上限 200 万字符，账单上限 50000 笔，分类每种最多 50 个。云端保存不等于独立备份，建议定期导出 JSON；备份文件未加密，请妥善保管。清除本地存储会移除未迁移的旧账本和待确认请求，因此应先完成同步与备份。

## 代码结构

- `src/core/ledger.ts`：金额计算、校验、旧版兼容、预算/分类、备份合并、统计与 CSV。
- `src/core/insights.ts`：两端共用的范围筛选、排序、预算草稿复制、每日额度和同进度统计；保留现有数据格式。
- `src/services/ledger.ts`：云端/本地适配、共享状态与导航。
- `src/components/BillList.vue`：账单列表展示。
- `src/pages/`：首页、明细/日历、记账、统计、预算、分类、数据备份和我的。
- `tests/ledger.test.cjs`：数据完整性、金额、预算、分类、升级、备份、日历边界测试。
- `tests/insights.test.cjs`：组合筛选、金额边界、预算复制隔离、跨年与闰日统计、未来账单排除测试。
- `tests/ui-features.test.cjs`：两端预算草稿、取消/失败/权限保护、刷新冲突、小程序筛选与统计钻取交互测试。

- `src/services/auth.ts`：微信登录、会话校验、页面拦截和退出。
- `cloudfunctions/ledger/features.js`：群组权限、用户资料、周期算法及定时处理。
- `tests/features.test.cjs`：群组隔离、共享预算、资料归属、定期去重、并发重试及日历边界。
- `tests/auth.test.cjs`：登录拦截、退出清理、账号切换及旧请求竞态测试。
- `src/core/cloud-client.ts`：同步分页、持久化待确认请求及恢复。
- `cloudfunctions/ledger/`：可信微信身份、事务、并发控制及幂等写入。
- `tests/cloud.test.cjs`：模拟数据库的隔离、事务回滚、分页、迁移及请求恢复测试。

模板来源：https://github.com/dcloudio/uni-preset-vue/tree/vite-ts

图标 PNG 已提交，无需额外生成。需要修改图标时可在安装 Pillow 的 Python 环境运行 `python scripts/build-icons.py`。

## 开源许可证

本项目原创代码采用 [MIT License](LICENSE)，保留现有版权声明。允许使用、修改、分发和商业使用；分发代码或其重要部分时须保留版权声明和许可文本。软件按现状提供，不作担保。

第三方依赖仍遵循各自许可证：直接依赖中的 uni-app 相关包使用 Apache-2.0，Vue、vue-i18n 和微信云开发 wx-server-sdk 使用 MIT。分发第三方代码时应保留对应许可证、版权声明及适用的 NOTICE；本项目的 MIT 许可证不替代第三方许可要求，也不授权访问用户账单、头像等个人数据。

## 本地部署配置与公开仓库

首次克隆后执行：

```powershell
pnpm install --frozen-lockfile
if (!(Test-Path -LiteralPath .env.local)) { Copy-Item .env.example .env.local }
# 在 .env.local 填入自己的 XQ_APP_ID 和 XQ_CLOUD_ENV
pnpm setup:local
```

`.env.local`、`project.config.json`、`src/manifest.json`、`src/config/cloud.local.ts` 和 `cloudfunctions/ledger/local-config.json` 均为本地文件，不提交 Git。构建及开发命令会自动从本地环境生成配置；共享配置请修改 `project.config.template.json` 和 `src/manifest.template.json`。云函数部署前先执行 `pnpm setup:local`，将生成的云函数本地配置一起部署，或在云函数环境变量中设置 `XQ_APP_ID`。缺少 AppID 时云函数拒绝业务请求，不会跳过身份校验。

AppID 和云环境 ID 是路由标识，不是访问密钥，但公开仓库不包含维护者的实际部署值。不要提交 AppSecret、访问令牌、私钥、云服务密钥、账单导出或包含个人信息的截图；不要将密钥写入任何前端环境变量。历史提交中的信息不会因普通删除提交消失，历史清理与密钥轮换需单独处理。

## 电脑端开发与部署

电脑端由 Electron 和独立 Vue 页面构成，复用账本金额、分类、同步与并发校验。打开电脑端后获取一次性小程序码，手机在小程序确认并核对六位数字，电脑获得独立、短期有效的云端会话；关联同一小程序账号和群组账本。电脑端支持组合筛选与 CSV 导出、收支日历、月度/年度统计、总预算与分类预算、预算复用及每日额度、金额加减与复制账单，以及分类、群组、定期项目。新增筛选、预算和统计与小程序使用同一套计算逻辑；资料修改、完整 JSON 备份恢复仍在小程序端操作。

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm build:desktop-gateway
pnpm desktop
pnpm package:desktop
```

Electron 45 开发与打包需要 Node.js 22.12 或更高版本。桌面窗口的请求只连接 `.env.local` 中 `XQ_DESKTOP_API_URL` 指定的 HTTPS 网关；打包前配置该地址，再重新执行 `pnpm package:desktop`。生成的 `release/` 和本地配置均不提交到 Git。安装包未进行数字签名。

部署前需：①在相同云环境部署更新后的 `ledger` 和独立的 `desktop-gateway`；②只为 `desktop-gateway` 创建 HTTPS 网关，禁止将原 `ledger` 云函数暴露为匿名 HTTP；③仅在云函数服务端环境变量配置 `XQ_WECHAT_APP_SECRET`，不要填写到 `.env.local`、仓库、安装包或聊天消息中；④按小程序代码版本设置 `XQ_MINI_ENV` 为 `release`、`trial` 或 `develop`，并确保对应版本已包含 `pages/desktop-login/index`；⑤在网关层配置按来源限流和配额，保护未登录接口免于滥用。云函数另对二维码生成设全局限额（每分钟 30 次、每天 500 次，按 UTC 时间窗口），但全局限额无法代替网关防护，且可能因恶意请求造成其他用户暂时无法获取登录码。服务端需能访问微信接口，且满足微信接口的 IP 白名单等平台配置。

将网关 URL 作为 `XQ_DESKTOP_API_URL` 配置在本机 `.env.local` 后构建安装包。AppSecret 只属于服务端，不要发送给他人。

电脑扫码联调时，先上传包含 `pages/desktop-login/index` 的小程序代码并设为体验版，在本机 `.env.local` 设置 `XQ_MINI_ENV=trial`，运行 `pnpm build:desktop-gateway` 后重新部署网关。正式发布后改为 `release` 并重新构建部署。若云端已有同名环境变量，它会优先于本地生成的配置。正式版登录码会校验页面存在；开发／体验版按对应版本生成，不依赖正式版中是否已有该页面。网关只返回微信接口错误的阶段与数字错误码，不返回原始错误文本、访问令牌或密钥。
