# Advertising setup and ad-free passes

[简体中文](membership.md) · [README](../README.en.md)

## Advertising in v1.6.0

The 21 scenarios include 10 [native template](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/ad/custom-ad.html) placements, 10 [banner](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/ad/banner-ad.html) placements and one optional splash ad managed by WeChat.

1. The default `XQ_AD_MODE=smart` keeps code-managed in-page ads off. Disable smart ads in the WeChat console before switching modes to prevent overlap.
2. Create ad units in the WeChat console using the formats available to your account. In your untracked `.env.local`, set `XQ_AD_MODE=managed` and enter the corresponding `adunit-` IDs in the order shown in [`.env.example`](../.env.example). Empty slots stay hidden. Legacy IDs do not populate the new slots.
3. Run `pnpm setup:local` and `pnpm build:mp-weixin`. Switch ledgers and views on a real device to check placement. Keep `.env.local` and generated `src/config/ads.local.ts` out of Git.

### In-page placements

Each of the eight pages displays at most one ad. It scrolls with the content, and the app does not auto-refresh it. Ads load only after the server confirms that a signed-in account has no active pass. Guests and accounts with pending or failed checks see no in-page ads. The entry editor, sign-in, desktop sign-in confirmation, profile editor, backup, cloud sync and ad-free pass pages have no in-page placements.

| # | View | Suggested format | Environment variable |
| --- | --- | --- | --- |
| 1 | Home · personal ledger | Native · horizontal image and text | `XQ_AD_HOME_PERSONAL_UNIT_ID` |
| 2 | Home · group ledger | Native · horizontal image and text | `XQ_AD_HOME_GROUP_UNIT_ID` |
| 3 | Records · month | Native · in-feed | `XQ_AD_RECORDS_MONTH_UNIT_ID` |
| 4 | Records · custom range | Native · in-feed | `XQ_AD_RECORDS_RANGE_UNIT_ID` |
| 5 | Records · all dates | Native · in-feed | `XQ_AD_RECORDS_ALL_UNIT_ID` |
| 6 | Records · calendar | Native · in-feed | `XQ_AD_RECORDS_CALENDAR_UNIT_ID` |
| 7 | Statistics · monthly expenses | Native · horizontal image and text | `XQ_AD_STATS_MONTH_EXPENSE_UNIT_ID` |
| 8 | Statistics · monthly income | Native · horizontal image and text | `XQ_AD_STATS_MONTH_INCOME_UNIT_ID` |
| 9 | Statistics · yearly expenses | Native · horizontal image and text | `XQ_AD_STATS_YEAR_EXPENSE_UNIT_ID` |
| 10 | Statistics · yearly income | Native · horizontal image and text | `XQ_AD_STATS_YEAR_INCOME_UNIT_ID` |
| 11 | My · personal ledger | Banner | `XQ_AD_ABOUT_PERSONAL_UNIT_ID` |
| 12 | My · group ledger | Banner | `XQ_AD_ABOUT_GROUP_UNIT_ID` |
| 13 | Budget · personal ledger | Banner | `XQ_AD_BUDGET_PERSONAL_UNIT_ID` |
| 14 | Budget · group ledger | Banner | `XQ_AD_BUDGET_GROUP_UNIT_ID` |
| 15 | Categories · expenses | Banner | `XQ_AD_CATEGORIES_EXPENSE_UNIT_ID` |
| 16 | Categories · income | Banner | `XQ_AD_CATEGORIES_INCOME_UNIT_ID` |
| 17 | Groups · personal ledger selected | Banner | `XQ_AD_GROUPS_PERSONAL_UNIT_ID` |
| 18 | Groups · group ledger selected | Banner | `XQ_AD_GROUPS_GROUP_UNIT_ID` |
| 19 | Recurring entries · monthly | Banner | `XQ_AD_RECURRING_MONTHLY_UNIT_ID` |
| 20 | Recurring entries · weekly | Banner | `XQ_AD_RECURRING_WEEKLY_UNIT_ID` |

### Scenario 21 · WeChat splash ad

Set `XQ_AD_SPLASH_ENABLED=true` only if splash ads are available and enabled for your account in the WeChat console. The default is `false`. The flag only enables a [splash status check](https://developers.weixin.qq.com/miniprogram/dev/api/ad/wx.getShowSplashAdStatus.html) at launch. It requires no unit ID and does not trigger an interstitial. WeChat decides whether to show a splash ad. The client cannot force it to appear or guarantee suppression for pass holders. To turn it off, disable it in the console, reset the local flag to `false` and rebuild.

## Ad-free passes (purchases paused)

Pass entry points and new purchases remain disabled. Existing orders and entitlements are retained. Configuring in-page ads does not enable purchases. Before resuming sales, disable smart ads and splash ads in the console, verify ad suppression for pass holders and restore both the client purchase flow and server order creation.

CNY 9.90 buys 30 × 24 hours without automatic renewal. Entitlement belongs to the signed-in account and follows it across phones. Group members do not share it. Renewal adds 30 days from the later of server fulfillment time or the existing expiry. When enabled, Home and My open the same pass page with expiry, purchase history, order checks and support. Only server-confirmed payment grants access. H5 is a preview. Purchase requires a compatible WeChat mini program client, with Apple IAP enabled separately for iOS.

## Database

Create `xq_users` and `xq_orders` in the existing ledger environment, both **administrator-only read/write**. Keep `xq_books`, `xq_entries` and `xq_requests`. `xq_users` uses the existing accountId as document ID, stores profile/group links and membership, and computes active status against server time. `xq_orders` stores purchases, integer-cent amounts and fulfillment/refund records. Clients cannot directly modify either collection.

Existing `xq_books/profile_*` records migrate on access while preserving originals and ledger IDs. Invalid data or a failed write preserves the original. Deploy the updated desktop gateway together with ledger so it uses the same profile store.

## Server configuration

Configure these only in the cloud functions' server environment, never frontend files, `.env.local`, Git or chat:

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

Use the same AppID as the existing project/product. Missing configuration blocks purchase signing.

## Deployment

1. Create the two collections and publish a CNY 9.90 pass product in the WeChat console.
2. Run `pnpm build:cloud`, `pnpm build:desktop-gateway` and `pnpm build:payment-notify`; deploy all three functions to the same environment.
3. Keep ledger off anonymous HTTP. Give payment-notify its own HTTPS endpoint; it verifies encrypted WeChat messages before processing them.
4. Configure the callback URL, matching Token/AES key, **safe/encrypted mode and JSON format**, and subscribe to fulfillment, refund-result and complaint notifications. Do not configure the optional iOS refund-inquiry event for this implementation; final refund results are handled through refund notifications.
5. Upload the five-minute `ledgerRecurring` trigger from `ledger/config.json` for recurring entries and payment recovery. Configure server variables, confirm the advertising switch and iOS capability, then rebuild/upload the mini program. Follow order status checks to confirm fulfillment and account recovery.

The notification build copies shared modules; generated files are ignored. Order checks and the five-minute trigger recover lost notifications and retry delivery acknowledgements. Add `xq_orders` indexes on `owner ASC, type ASC, createdAt DESC` and `paymentSync ASC, queryAfter ASC`. Duplicate notifications cannot extend membership twice, and refunds reclaim the corresponding entitlement. Support handles refunds with the relevant payment channel; iOS users apply through App Store purchase history. A refund request is not a confirmed refund.

Before enabling purchases, verify ordinary/paid-account advertising, cancellation, exactly-once fulfillment, foreground recovery, renewal, refunds and account switching on real devices. Operators must confirm real payment/refund actions; simulated tests do not perform real transactions.

References: [virtual payment](https://developers.weixin.qq.com/miniprogram/dev/platform-capabilities/business-capabilities/virtual-payment), [order query](https://developers.weixin.qq.com/miniprogram/dev/server/API/VirtualPayment/api_query_order), [message push](https://developers.weixin.qq.com/miniprogram/dev/framework/server-ability/message-push.html).
