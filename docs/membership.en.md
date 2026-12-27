# VIP monthly pass and advertising setup

[简体中文](membership.md) · [README](../README.en.md)

## VIP monthly pass in v1.7.0

Open the **VIP monthly pass** from Home or My in the WeChat mini program. Guests can review the benefits before signing in. Once signed in, check the product and price on the pass page, then confirm the purchase through WeChat. Signing in does not place an order.

**Each CNY 9.90 purchase removes in-page ads for 30 days. WeChat may still show a splash ad at launch.**

- Purchases are one-time payments with no automatic renewal. The 30 days (30 × 24 hours) start when the server confirms payment and activates the pass. An early renewal adds 30 days to the current expiry. If the pass has expired, a new term starts at activation.
- The pass covers personal and group ledgers for the purchasing account. Sign in with the same account on another phone to restore it. Other group members need their own passes.
- The pass page shows the expiry date and order history. If the pass has not appeared after payment, refresh the page or check the order status. Contact support with the order number if needed. Avoid paying again while confirmation is pending.
- H5 supports previews only. Purchases require a WeChat client that supports virtual payments. Apple devices require iOS 15 or later, WeChat 8.0.68 or later and a mainland China App Store account. The operator must also enable Apple IAP in the console and the corresponding server setting.

## Advertising setup

The app supports 20 in-page [native template ads](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/ad/custom-ad.html) and one optional splash ad managed by WeChat.

1. The default `XQ_AD_MODE=smart` keeps code-managed in-page ads off. Disable smart ads in the WeChat console before switching modes to prevent overlap.
2. Manage placements under Native Template Ads in the WeChat console. Keep existing native template IDs and create only the missing units listed below. In your untracked `.env.local`, set `XQ_AD_MODE=managed` and enter the corresponding `adunit-` IDs in the order shown in [`.env.example`](../.env.example). Empty slots stay hidden. Legacy IDs do not populate the new slots.
3. Run `pnpm setup:local` and `pnpm build:mp-weixin`. Switch ledgers and views on a real device to check placement. Keep `.env.local` and generated `src/config/ads.local.ts` out of Git.

### In-page placements

Each of the eight pages displays at most one ad. It scrolls with the content, and the app does not auto-refresh it. Ads load only after the server confirms that a signed-in account has no active pass. Guests and accounts with pending or failed checks see no in-page ads. The entry editor, sign-in, desktop sign-in confirmation, profile editor, backup, cloud sync and VIP pass pages have no in-page placements.

Use an in-feed template for the four Records views and a compact horizontal image-and-text template for the other 16 views. Choose from the templates available to your account. The suggested names below match the Chinese setup guide.

| # | View | Suggested ad unit name | Environment variable |
| --- | --- | --- | --- |
| 1 | Home · personal ledger | 首页-个人账本-横版图文 | `XQ_AD_HOME_PERSONAL_UNIT_ID` |
| 2 | Home · group ledger | 首页-群组账本-横版图文 | `XQ_AD_HOME_GROUP_UNIT_ID` |
| 3 | Records · month | 账单-按月查询-信息流 | `XQ_AD_RECORDS_MONTH_UNIT_ID` |
| 4 | Records · custom range | 账单-自选日期-信息流 | `XQ_AD_RECORDS_RANGE_UNIT_ID` |
| 5 | Records · all dates | 账单-全部记录-信息流 | `XQ_AD_RECORDS_ALL_UNIT_ID` |
| 6 | Records · calendar | 账单-日历视图-信息流 | `XQ_AD_RECORDS_CALENDAR_UNIT_ID` |
| 7 | Statistics · monthly expenses | 统计-月支出-横版图文 | `XQ_AD_STATS_MONTH_EXPENSE_UNIT_ID` |
| 8 | Statistics · monthly income | 统计-月收入-横版图文 | `XQ_AD_STATS_MONTH_INCOME_UNIT_ID` |
| 9 | Statistics · yearly expenses | 统计-年支出-横版图文 | `XQ_AD_STATS_YEAR_EXPENSE_UNIT_ID` |
| 10 | Statistics · yearly income | 统计-年收入-横版图文 | `XQ_AD_STATS_YEAR_INCOME_UNIT_ID` |
| 11 | My · personal ledger | 我的-个人账本-横版图文 | `XQ_AD_ABOUT_PERSONAL_UNIT_ID` |
| 12 | My · group ledger | 我的-群组账本-横版图文 | `XQ_AD_ABOUT_GROUP_UNIT_ID` |
| 13 | Budget · personal ledger | 预算-个人账本-横版图文 | `XQ_AD_BUDGET_PERSONAL_UNIT_ID` |
| 14 | Budget · group ledger | 预算-群组账本-横版图文 | `XQ_AD_BUDGET_GROUP_UNIT_ID` |
| 15 | Categories · expenses | 分类-支出-横版图文 | `XQ_AD_CATEGORIES_EXPENSE_UNIT_ID` |
| 16 | Categories · income | 分类-收入-横版图文 | `XQ_AD_CATEGORIES_INCOME_UNIT_ID` |
| 17 | Groups · personal ledger selected | 群组-个人账本-横版图文 | `XQ_AD_GROUPS_PERSONAL_UNIT_ID` |
| 18 | Groups · group ledger selected | 群组-群组账本-横版图文 | `XQ_AD_GROUPS_GROUP_UNIT_ID` |
| 19 | Recurring entries · monthly | 定期记账-每月-横版图文 | `XQ_AD_RECURRING_MONTHLY_UNIT_ID` |
| 20 | Recurring entries · weekly | 定期记账-每周-横版图文 | `XQ_AD_RECURRING_WEEKLY_UNIT_ID` |

### Scenario 21 · WeChat splash ad

Splash ads can stay enabled in the WeChat console. If enabled, change `XQ_AD_SPLASH_ENABLED` from its default of `false` to `true` and rebuild. The flag only enables a [splash status check](https://developers.weixin.qq.com/miniprogram/dev/api/ad/wx.getShowSplashAdStatus.html) at launch. It requires no unit ID and does not trigger an interstitial. WeChat controls splash ads, which are outside the scope of the VIP pass. If you disable them in the console, reset the local flag to `false` and rebuild.

## Database

In the existing ledger environment, create `xq_users` and `xq_orders` if missing. Keep `xq_books`, `xq_entries` and `xq_requests`. Set all five collections to **administrator-only read/write**. If the Data Permissions tab says the settings apply only to mini program requests, select **所有用户不可读写** (deny client reads and writes). The console and cloud functions retain access.

`xq_users` uses the existing accountId as document ID, stores profile/group links and membership, and computes active status against server time. `xq_orders` stores purchases, integer-cent amounts and fulfillment/refund records. Clients cannot directly modify either collection.

Existing `xq_books/profile_*` records migrate on access while preserving originals and ledger IDs. Invalid data or a failed write preserves the original. Deploy the updated desktop gateway together with ledger so it uses the same profile store.

## Server configuration

After listing the product, configure payments in the cloud functions' server environment. Set `XQ_AD_MODE=managed` on both the client and server. Keep payment parameters and credentials on the server and out of frontend files, `.env.local`, Git and chat.

| Variable | Purpose |
| --- | --- |
| `XQ_VPAY_ENABLED` | Set to `true` only after advertising and payment configuration are ready |
| `XQ_AD_MODE` | Also set to `managed` on the server |
| `XQ_VPAY_OFFER_ID` | Virtual-payment OfferID |
| `XQ_VPAY_PRODUCT_ID` | Published pass product ID, priced at 990 cents, quantity 1 |
| `XQ_VPAY_APP_KEY` | Production AppKey |
| `XQ_WECHAT_APP_SECRET` | Mini program AppSecret |
| `XQ_VPAY_IOS_ENABLED` | `true` only after Apple IAP is enabled |
| `XQ_VPAY_NOTIFY_TOKEN` | Message-push Token |
| `XQ_VPAY_NOTIFY_AES_KEY` | Message-push EncodingAESKey |

Use the same `XQ_APP_ID` as the mini program that owns the product. The server signs payment requests only when the required configuration is complete and purchases are enabled.

New orders require the pass terms introduced in 1.7.0. The client must send matching values for `plan` (`ad_free_month`), `priceCents` (990), `durationDays` (30) and `termsVersion` (1). The app uses `plan` internally. Set the WeChat product ID separately in `XQ_VPAY_PRODUCT_ID`. The server determines the amount and duration from its own product configuration. Older clients that omit these fields or submit different terms must update before placing a new order. Existing orders and previously granted benefits remain valid.

## Deployment

1. Check both collections and their access settings. Verify that the published VIP pass costs CNY 9.90, matches `XQ_VPAY_PRODUCT_ID` and clearly states that it removes in-page ads only.
2. Run `pnpm build:cloud`, `pnpm build:desktop-gateway` and `pnpm build:payment-notify`. Deploy `ledger`, `desktop-gateway` and `payment-notify` to the same cloud environment.
3. Configure the server variables for `ledger` and `payment-notify`. Both functions need `XQ_WECHAT_APP_SECRET` and `XQ_VPAY_APP_KEY` to query WeChat orders. Keep `ledger` off anonymous HTTP. Give `payment-notify` its own HTTPS endpoint. It verifies and decrypts fulfillment messages and checks the payment against the WeChat order.
4. Configure the callback URL, matching Token and EncodingAESKey, **safe/encrypted mode and JSON format**. Subscribe to fulfillment, refund-result and complaint notifications. Refund notifications provide the final result, so the optional iOS refund-inquiry event is unnecessary here.
5. Upload the five-minute `ledgerRecurring` trigger from `cloudfunctions/ledger/config.json` for recurring entries and payment recovery. Check the cloud logs to confirm that the trigger runs.
6. After configuring advertising and payments, enable purchases on the server, rebuild the mini program and upload it. Verify the product, payment notifications, order status and pass benefits in a trial build before release.

The notification build copies shared modules into the function directory. Keep the generated files out of Git. Order checks and the five-minute trigger recover lost notifications and retry delivery acknowledgements. Add `xq_orders` indexes on `owner ASC, type ASC, createdAt DESC` and `paymentSync ASC, queryAfter ASC`. Duplicate notifications cannot extend membership twice. A confirmed refund reclaims the corresponding entitlement. Contact support about refunds or use App Store purchase history on iOS.

## Release checks

On a real device, verify that an ordinary account can load in-page ads and a VIP account sees none in either personal or group ledgers. WeChat may show a splash ad to either account.

Check cancellation, exactly-once fulfillment, foreground recovery, renewal, the return of in-page ads after expiry, refunds and account switching. Operators must confirm real payments and refunds. Simulated tests do not perform real transactions.

See the WeChat documentation for [virtual payments](https://developers.weixin.qq.com/miniprogram/dev/platform-capabilities/business-capabilities/virtual-payment), [order queries](https://developers.weixin.qq.com/miniprogram/dev/server/API/VirtualPayment/api_query_order) and [message push](https://developers.weixin.qq.com/miniprogram/dev/framework/server-ability/message-push.html).
