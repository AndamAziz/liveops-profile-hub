# Kurd Tik — Android integration handoff

This is a real backend/web companion, not a native Android APK. Keep Kotlin/Compose, LiveKit Android, Media3 and Play Billing in a separate Android repository.

## Existing and new contracts
Machine-readable contract: `GET /api/public/v1/openapi.json`. It contains only public contract metadata, no credentials or account data. All other `/api/public/v1` operations independently validate `Authorization: Bearer <user access token>` and return no-store JSON. Refresh sessions through the selected Cloud auth SDK; do not use the administrator identity for ordinary users.

`POST /community` is a discriminated operation envelope. Examples:
```json
{"op":"directory","q":"","feed":"following","page":0}
```
```json
{"op":"social","action":"follow","target":"user-uuid"}
```
```json
{"op":"report","target":"user-uuid","room":"room-uuid","reason":"Harassment","details":"Context"}
```
Use `profile`, `save_profile`, `history`, `notifications`, `notification_read`, `blocked`, `close_account` and `room` as defined in OpenAPI. Identity never comes from a body field. Profile/directory DTOs never expose email, roles, wallet or moderation history. Usernames use lowercase Latin letters/digits/underscore, 3–34 characters; display names and biographies support Sorani Unicode. Avatars are own-folder JPEG/PNG/WebP uploads up to 2 MB.

`POST /live/interactions`:
- `chat`: roomId, body, idempotencyKey. Reuse the UUID on a retry of the same message. One message/second and five/rolling ten seconds remain server enforced across rooms.
- `control`: roomId and like/unlike/mute/unmute/block/unblock/hide_message/moderator_add/moderator_remove/settings. Target/message IDs depend on the action. A moderator has room-local rights only; only host/admin assigns moderators and changes comment settings.
- `guest`: invite/accept/reject/cancel/leave with room/receiver/invitation IDs. Acceptance is recipient-only, expiry is checked server-side, and only one accepted guest per room is supported.
- `viewers`, `inbox`, `end_room`, `preferences` return server data, never client counts.

## Live identity and status
Room `status=live` is legacy logical activity; it does not prove video. `media_state=live`, a verified host video-track callback, is required for discovery. Test-only rooms never enter production discovery. `none/provisioning/connecting/live/ended` must not be presented as interchangeable. Render an explicit unavailable/reconnecting state, never a fake stream preview.

`POST /media/token` takes only roomId. Server grants publishing to the room host or accepted guest, subscription to authorized users, and disables client data publishing. TTL is 300 seconds. Never place provider API secret in Android. WebRTC media is separate from chat/score APIs. PK viewers can subscribe to the two authorized participant rooms; verify audio synchronization, resource use and host-to-host experience on Android before release. Guest removal/ban must also revoke existing provider participants, not just change a database row.

Verified provider webhook: `/api/public/livekit/webhook`; HS256 issuer/expiry and SHA-256 body digest are checked, event IDs are persisted for deduplication, and stale events cannot replace newer room state. No endpoint pretends success without provider configuration.

**Release gap:** these are integration foundations, not verified provider operation. Existing provider participants are not yet forcibly removed by room/guest/ban actions, client token renewal and native two-room PK playback are not verified. Do not enable streaming until provider-side termination, signed real webhook samples and device tests pass. See `ADVANCED_LIVE_VERIFICATION.md` for the actual evidence.

## Realtime and continuity
Use private `room:<uuid>`, authorized `battle:<uuid>`, own `host:<uuid>` for host invitations and own `user:<uuid>` for notifications. Broadcasts are data-free doorbells; refetch authoritative snapshots/events using bounded queries and cursors. Never broadcast wallet rows. Reconnect by snapshot plus event cursor, deduplicate event IDs, and do not replay historical animations on initial entry.

The web companion opens profile previews in a modal without unmounting room media. Native Compose must retain the player/LiveKit session in a room-scoped ViewModel while opening a profile sheet. Back/close returns to the same session. Display name, username, avatar, level and badge belong beside chat authors. Likes are one per user per room and never modify Kurd Tik PK scores.

## Economics and deletion
Current gift credit remains spendable as explicitly requested for now. Test coins are not purchased currency. Collusive coin recycling is a production-payment blocker until the economy is revised; do not market creator balances as withdrawable cash.

`close_account` requires confirmation `DELETE`, applies a durable profile tombstone, closes hosted rooms, removes follows/blocks/notifications, soft-deletes auth and removes own avatar files. Financial, audit and historical moderation/chat/event evidence is retained pending a reviewed retention policy. Failed auth/storage cleanup stays in the admin queue for retry. This is account closure, not a claim that every historical personal datum has been erased. The sole administrator cannot delete their account through this normal-user operation.

## External configuration still required
- **LiveKit Cloud:** create a project at https://livekit.io ; server `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`. The secret is private; the API key identifies the issuer, but keep the pair server-side. Configure the deployed webhook URL and sign events. Verify quotas, media removal and latency before public streaming.
- **HLS/CDN:** choose managed delivery, configure actual egress, signed playback and native Media3. A base URL alone is not a deployed transcoder/CDN. No CDN account or playback pipeline is configured here.
- **FCM:** Firebase project and HTTP v1 sender authorization; native app SDK, notification permission and device-token lifecycle. No push is sent by this stage.
- **Google Play:** Play Console app/product definitions, native billing library and server receipt-verification access; no real purchase endpoint or coin credit from unverified receipts exists.
- **Monitoring:** provider telemetry, log retention, budget alerts and media QoE metrics; current admin numbers are database counts, not a capacity certificate.

Private credentials belong in a secure connector or Project Settings → Secrets, not source files, chat, committed environment files or Android resources. Do not reuse Logo.dev credentials for any of these providers. No provider account, token capability, 50,000-viewer quota or production bill is inferred from an environment-variable name.

## Required Android release tests
Real two-device camera/mic/publish/subscribe, lifecycle/audio focus, network interruption, verified provider shutdown, guest consent/removal, 3/300/60 PK timing, idempotent gift and chat retries, profile-preview playback continuity, scoped moderator denials, RTL/glyph/font scaling, verified Play purchase/refund flows, retention/deletion policy and media load tests. None is replaced by an HTTP unit test or web preview screenshot.