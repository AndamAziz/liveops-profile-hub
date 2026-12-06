# LiveOps Phase 1 architecture

Phase 1 provides the backend foundation, Android-facing API conventions, and a restricted administration console. It contains no live video, payment processing, CDN delivery, or production capacity claim.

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
- Clients cannot write wallets, ledger entries, purchases, gifts, gift transactions, PK participants, or PK scores.
- `process_gift()` runs as a single database transaction, locks wallets in a deterministic order, verifies the active room, gift, balance, and optional active PK battle, then writes ledger entries, score events, and audit records.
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
| POST | `/api/public/v1/gifts/send` | Atomic, idempotent gift transaction |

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
- Live rooms: create/start/end rooms, discovery, viewer join/leave, participant/co-host invitations.
- Chat: send and paginate messages, real-time subscriptions, moderation filters.
- PK battles: invite, accept, start, end, scoreboard, result history.
- Gifts and wallet: active gift catalog, paginated wallet history.
- Purchases: package catalog, verified checkout, store receipt or provider webhook processing.
- Notifications and safety: list/read notifications, reports, moderation decisions, blocks.

## Deferred infrastructure

- **LiveKit / WebRTC:** room service, short-lived signed room tokens, host and co-host publishing, permissions, and webhook reconciliation.
- **HLS + CDN:** streaming egress, CDN distribution, playback authorization, latency targets, recording policy, and real load testing.
- **Payments:** Google Play Billing and/or another approved provider, server-side receipt verification, refunds, fraud controls, and ledger-backed coin credit.

## Phase 1 limits

Admin pages intentionally contain no operational actions yet. Capacity targets must be established through future load testing.
