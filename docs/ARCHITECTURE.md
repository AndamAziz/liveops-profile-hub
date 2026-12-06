# Kurd Tik architecture — Phase 3

The app provides the backend foundation, Android-facing APIs, and a restricted administration console. Operational features include gifts, users and moderation, read-only wallets, server-owned levels, two-host PK battles, live chat and viewer counts. It contains no live video, payment processing, CDN delivery, or production capacity claim.

## Database relationships

```text
auth.users 1─1 profiles 1─1 wallets 1─* wallet_ledger
     │          │
     └─* user_roles
profiles *─* profiles via follows (follower_id → followed_id)
profiles 1─* live_rooms 1─* live_participants
                     ├─* live_viewer_sessions
                     ├─* chat_messages
                     └─* gift_transactions
pk_battles 1─* pk_participants 1─* pk_score_events
pk_participants *─1 live_rooms
gifts 1─* gift_transactions ─0..1 pk_battles
gift_transactions 1─* wallet_ledger
gift_transactions 1─0..1 pk_score_events
coin_packages 1─* purchases *─1 profiles
profiles 1─* notifications
profiles 1─* reports 1─* moderation_actions
profiles 1─* audit_logs (actor)
```

## Security model

- Roles: `user`, `host`, `moderator`, `admin`, stored only in `user_roles` and checked via `has_role()`.
- Every public table has row-level security. Clients can read only rows they own or participate in; admins can read all records.
- Client-writable fields are limited to the owner’s profile display name, avatar URL, and bio; their own follows; and notification read state.
- Clients cannot write wallets, ledger entries, purchases, gift transactions, PK participants, PK scores, or user level totals. Verified admins may add, edit and hide gifts through role-checked server functions and matching RLS policies; deletion is not exposed.
- `process_gift()` runs as a single database transaction, locks wallets in a deterministic order, verifies the active room, gift and balance, and automatically finds the recipient’s active PK battle, then writes ledger entries, score events, and audit records.
- `(sender_id, idempotency_key)` is unique. Retrying the same request returns the original transaction; reusing a key with different details is rejected.
- Ledger, gift transactions, PK score events, moderation actions, and audit logs reject updates and deletes.
- The first admin role for the confirmed `andam@outlook.com` account is assigned once and written to the audit log.

## Android API endpoints

All endpoints require `Authorization: Bearer <access token>` from the shared auth service and return JSON with `Cache-Control: no-store`.

### Implemented

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/public/v1/me` | Current user’s profile |
| PATCH | `/api/public/v1/me` | Update display name, avatar URL, and bio |
| GET | `/api/public/v1/wallet` | Current user’s coin balance |
| POST | `/api/public/v1/gifts/send` | Atomic, idempotent gift transaction with server level and total |
| GET | `/api/public/v1/chat?roomId=uuid&before=ISO-date` | Bounded readable chat history with name, level and badge |

`POST /gifts/send` body:

```json
{
  "recipientId": "uuid",
  "roomId": "uuid",
  "giftId": "uuid",
  "quantity": 1,
  "idempotencyKey": "uuid",
  "battleId": "uuid (optional)"
}
```

The sender always comes from the verified token. Wallet amounts, totals, and PK scores are never accepted from the client.

### Required later

- Auth/session: sign up, sign in, refresh, sign out, password reset, account deletion.
- Profiles and social: public profile lookup, follow/unfollow, follower lists.
- Live rooms: end rooms, discovery and participant/co-host invitations.
- Chat: richer history pagination, reporting and native Android rendering.
- PK battles: native Android rendering for implemented host invitation/acceptance and random matching workflows.
- Gifts and wallet: paginated wallet history; active catalog and animation metadata are implemented.
- Purchases: package catalog, verified checkout, store receipt or provider webhook processing.
- Notifications and safety: list/read notifications, reports, moderation decisions, blocks.

## Deferred infrastructure

- **LiveKit / WebRTC:** room service, short-lived signed room tokens, host and co-host publishing, permissions, and webhook reconciliation.
- **HLS + CDN:** streaming egress, CDN distribution, playback authorization, latency targets, recording policy, and real load testing.
- **Payments:** Google Play Billing and/or another approved provider, server-side receipt verification, refunds, fraud controls, and ledger-backed coin credit.

## Phase 2 levels

- `profiles.total_coins_sent` is incremented by an AFTER INSERT trigger on `gift_transactions`; it includes only successful sent gifts, never received gifts or purchases.
- `profiles.level` is a stored generated column: `min(50, floor(sqrt(total_coins_sent / 100)) + 1)`. Reaching level L needs `100 × (L − 1)²` lifetime coins; thresholds are 0, 100, 400, 900, …, 240,100 for level 50. Each successive level costs more than the previous one.
- Bronze: 1–10; silver: 11–20; gold: 21–30; diamond: 31–40; royal: 41–50.
- Each crossed level records one append-only `level_up_events` row with `event_type='level_up'`, linked to the gift transaction. A jump across multiple levels records each one. Idempotent retries never insert a new transaction or increment the total again.
- Profiles have column-scoped owner UPDATE privileges only for display name, avatar and bio. Level is generated, and lifetime sent coins have no authenticated UPDATE privilege. Admins cannot edit either value.
- Existing historical gift totals are backfilled without creating fake historical level-up events.
- The Android profile and gift APIs return server-derived level data; the chat history API returns a level badge alongside each author. The admin user activity dialog renders real chat messages with the same badge component. Native Android chat rendering remains in the separate Kotlin client.

## Phase 2 gifts

| Gift | Coins | Rarity |
| --- | ---: | --- |
| Rose Petal | 1 | common |
| Daf Drum | 10 | common |
| Newroz Fire | 50 | rare |
| Pomegranate | 100 | rare |
| Mountain Eagle | 500 | epic |
| Kurdish Dress | 1000 | epic |
| Dabke Dance | 2000 | epic |
| Golden Sun Flag | 5000 | legendary |
| Kurdistan Castle | 10000 | legendary |

Original local line illustrations are used, not TikTok assets. Admin gift editing chooses a validated illustration key, name, whole coin price, rarity and visibility. Hiding a gift prevents new sends; transaction prices remain immutable.

## Phase 2 verification

See [test results](PHASE2-TEST-RESULT.md). The real test sent one 100-coin Pomegranate between two isolated test users through the authenticated gift API and checked the result in the admin Users activity view and Wallets page. 27 automated tests passed, including all 50 level boundaries and exact catalog prices/rarities. Admin add/edit/hide/show, denied wallet/level edits, unauthenticated gift rejection, idempotent retry, chat badge data and mobile layout were checked.

## Limits

Reports remains a placeholder. Settings contains only the requested battle duration, victory-lap duration and booster controls. No payments, live video, streaming integrations or capacity claims were added. Capacity targets require future load testing.


## Phase 3 battles and live operations

- A verified host can create a logical live room; no video is provisioned. Only hosts may invite another live host or join a random matching queue. The recipient accepts or declines; direct battle creation, including by admins, is disabled. Invitations expire and queue leases last 60 seconds. Hosts cannot overlap invitations, countdowns, battles or victory laps.
- The server resolves the recipient's active battle even if the client omits `battleId`. One coin equals one point unless the snapshotted booster is enabled: each host's first scored gift receives x3 points, never x3 wallet credit or charge. Wallet transactions, deadline checks and scores serialize; retries add neither points nor events twice. Top three supporters per host derive from scored gift events, with deterministic ranking.
- Acceptance snapshots a three-second countdown, then scoring for the configured duration (default 300 seconds), followed by the configured victory lap (default 60 seconds). One invitation-expiry job is removed on acceptance; three self-removing SQL-only stage jobs own the lifecycle. The countdown job is scheduled at one-second resolution, sleeps to its deadline and removes itself; deadline-minute jobs sleep only to the exact stage second. There is no always-running scanner. Execution may lag under database load; read/gift paths recover overdue phases without trusting client clocks.
- `phase` is the authoritative lifecycle. Scoring-end stores `winner_id` and `result`, freezes scores and enters `victory_lap`; lap-end sets `finished_at` and `ended`. Equal scores are a draw. Admin Stop preserves history and an already-decided lap result, but awards no premature winner. Gifts in countdown/lap transfer coins without battle points.
- Private Realtime topics are `room:<uuid>`, `battle:<uuid>`, own `host:<uuid>` and `admin:live`. Named lifecycle/score/supporter/gift events and existing chat/viewer `changed` doorbells carry `{}` only. Safe animation payloads persist in append-only `live_events` and are fetched through the authenticated cursored room-event API; wallets/financial rows are never broadcast. Subscriptions live in effects, debounce refetches and refresh after reconnects. See `ANDROID_UI_SPEC.md` for names, data contracts and original Android presentation.
- All signed-in, non-banned users can read active logical rooms through the verified API. Historical room reads require the host or admin. Read access to private wallets, profiles and financial rows is unchanged. Realtime policy authorizes the same room/battle access; only admins can join `admin:live`.
- Viewer sessions are server-owned. Join and heartbeat are idempotent per user/room; send a heartbeat every 30 seconds, and leave on exit. Counts include distinct users seen within 60 seconds, excluding the host. Unclean disconnects disappear after the lease; the admin refetches counts every 30 seconds as a fallback. Admin monitoring does not join as a viewer.
- Chat allows one message per second and five messages in a rolling ten seconds across rooms. A per-user advisory lock makes parallel requests share the same limit. A rejected send returns HTTP 429, does not insert a message, and does not broadcast it. This custom database limiter is the user-approved workaround, not infrastructure-level request limiting.
- Admin mute defaults to ten minutes (1–1440 allowed), bans are indefinite until lifted. Mutes block chat; bans block room snapshots, joins, new gifts and host creation. Ban checks are enforced by server RPCs, and active viewer sessions are closed. Moderation and audit history are append-only. Existing private data access outside live operations is not revoked by a live ban.

### Additional Android API contracts

| Method | Path | Body / result |
| --- | --- | --- |
| POST | `/api/public/v1/rooms` | `{ title }` → `{ roomId }`, host only |
| GET | `/api/public/v1/rooms?roomId=uuid` | Room, viewerCount, serverTime, eventCursor, battle phase/scores/top supporters/result, last 50 messages with level/tier |
| POST | `/api/public/v1/rooms/action` | `{ roomId, action: join\|heartbeat\|leave\|chat, body? }` |
| POST | `/api/public/v1/chat` | Same chat action contract; GET remains bounded history with optional `before` |
| POST | `/api/public/v1/pk-battles` | Host actions: invite, accept, decline, queue_join, queue_leave; no client duration or scores |
| GET | `/api/public/v1/pk-battles` | Own host inbox/queue, or authenticated battle snapshot with `?battleId=uuid` |
| GET | `/api/public/v1/gifts` | Active catalog including animation_type |
| GET | `/api/public/v1/rooms/events?roomId=uuid&after=0` | Up to 100 ordered safe events and nextCursor |

Never send a client score, sender identity, viewer count, winner or wallet amount. Native Android UI/subscription wiring remains a separate Kotlin task. See `PHASE3-TEST-RESULT.md` for this phase's verification.
