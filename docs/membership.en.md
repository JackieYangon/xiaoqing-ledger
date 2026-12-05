# Ad-free pass and advertising setup

Membership entry points, new purchases and all code-managed ads are disabled in the current version. Existing order handling is retained. These instructions apply when restoring the feature; disable platform smart ads before restoration.
[简体中文](membership.md) · [README](../README.en.md)

## Purchase rules

CNY 9.90 buys 30 × 24 hours without automatic renewal. Entitlement belongs to the signed-in account and follows it across phones; group members do not share it. Renewal adds 30 days from the later of server fulfillment time or the existing expiry. Home and My open the same pass page with expiry, purchase history, order checks and support. Only server-confirmed payment grants access. H5 is a preview; purchase requires a compatible WeChat mini program client, with Apple IAP enabled separately for iOS.

## Advertising

Before selling an ad-free pass, disable all platform-managed “smart integration” ads in the WeChat console. Those injected ads are outside this repository's membership control. Create a code-managed native template ad unit (legacy home/about Banner units remain supported), then set local public configuration:

```dotenv
XQ_AD_MODE=managed
XQ_AD_CUSTOM_UNIT_ID=adunit-YOURCUSTOMID
XQ_AD_INTERSTITIAL_UNIT_ID=adunit-YOURINTERSTITIALID
XQ_AD_HOME_UNIT_ID=adunit-YOURHOMEID
XQ_AD_ABOUT_UNIT_ID=adunit-YOURABOUTID
```

Replace placeholders with actual unit IDs. At least one must be configured. Run `pnpm setup:local` and rebuild. Generated `src/config/ads.local.ts` is ignored by Git. The default `smart` mode disables code ads and pass purchases. In managed mode, code ads load only after a signed-in account is verified as not having an active pass. Unknown/offline entitlement does not load ads. Errors do not interrupt bookkeeping.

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

`XQ_AD_INTERSTITIAL_UNIT_ID` is an interstitial unit, distinct from Banner units. Home displays it at most once per process after verifying a signed-in non-member; guests and unknown entitlement do not show it. Banner IDs may remain empty when only the interstitial is configured.

`XQ_AD_CUSTOM_UNIT_ID` uses `ad-custom` on every page and takes precedence over legacy home/about Banner units. Do not put a native template ID in Banner settings. One placement follows page content; members, guests and unknown entitlement see no ads, and failed or closed ads collapse.
