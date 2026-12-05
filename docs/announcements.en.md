# Publishing announcements

[中文](announcements.md) · [README](../README.en.md)

Create `xq_announcements` in the app's cloud environment with administrator-only read/write permissions. Add a compound index: `status` ascending, `publishedAt` descending, `_id` descending. Build and deploy `ledger` and `desktop-gateway`, including `announcements.js`, then rebuild the mini program. The payment notification function does not need updating for announcements.

Publish through the cloud database console. Group administrators cannot publish global announcements. The read-only cloud API accepts this app's trusted WeChat context without requiring a ledger login and returns only public fields.

Create a draft document:

```json
{
  "_id": "notice_20261205_01",
  "status": "draft",
  "title": "小青账本更新说明",
  "content": "Announcement text.\nPlain text with line breaks.",
  "publishedAt": 0,
  "expiresAt": null
}
```

Use a new unique ID for each announcement (1–128 letters, digits, underscores or hyphens). Title is required, up to 60 characters; content is required, up to 2000 characters. Set `publishedAt` to a positive numeric Unix timestamp in milliseconds and `status` to `published`. A future timestamp schedules publication. Set `expiresAt` to null or a numeric Unix expiry timestamp in milliseconds. PowerShell: `[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()`. Change status back to `draft` to unpublish. Routine publications require no new app upload or function deployment.

The latest due published announcement is checked once per foreground visit after the first page is ready. Ties sort by ID descending. An expired or invalid latest item is suppressed without falling back to older items; unpublishing removes it from the query. Page navigation does not repeat the dialog, and there is no polling while foregrounded.

Only tapping “我已知晓” and successfully saving locally acknowledges a notice. Confirmation is scoped to the cloud environment and announcement ID on the current device, shared across account switches. It survives reopening but not clearing app data, reinstalling or switching devices. Editing an existing ID does not prompt acknowledged users again: publish a new ID for that. Failures do not erase data or block bookkeeping.

Membership entry points and startup initialization are commented out. Feature flags disable purchases and all code-managed ads; local advertising mode is `smart`. The backend rejects new membership orders while retaining existing order and entitlement handling. Platform smart ads are managed separately and may affect display timing. Ad-free passes are not currently sold.
