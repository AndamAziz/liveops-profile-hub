# Kurd Tik — Android live and battle UI specification

## Scope

This is the implementation specification for the separate native Android app, not an Android build. The current web project supplies authenticated APIs and server rules only. No live-video transport, payments, purchase buttons or copied TikTok assets are included.

## Original visual direction

Use the existing Kurd Tik identity: near-black charcoal surfaces, clear neutral text and one teal action color. Use the Kurd Tik sun emblem and the original Kurdish gift line illustrations (`rose`, `daf`, `fire`, `pomegranate`, `eagle`, `dress`, `dance`, `sun_flag`, `castle`). Never substitute another platform's logos, gift artwork, sounds, typography or animation sequences.

Android should reproduce the web's semantic roles, not introduce a second brand palette. Level tiers retain their bronze, silver, gold, diamond and royal colors; host B may use a neutral outlined score rail rather than a second bright action color. Use native system typography, 8dp maximum corner radius for framed controls, 16dp screen gutters, and at least 48dp touch targets. Respect safe areas, font scaling, screen readers, RTL layouts, and reduced motion. Icons must have accessible labels. Screen content must fit narrow phones without covering chat or controls.

## 1. Live room

```text
┌──────────────────────────────────┐
│ Sun  Host name [level]   viewers ×│
│                                  │
│        Room content area         │
│    (video is not implemented)    │
│                                  │
│ Small gift acknowledgement       │
│ [bronze 2] Roj: Newroz pîroz!     │
│ [silver 12] Ava: Welcome          │
│                                  │
│ [Write a message…] [send] [gift]  │
└──────────────────────────────────┘
```

The host identity, server viewer count and close control occupy the top safe area. The lower portion is a transparent or solid-charcoal chat layer depending on the eventual media implementation. Keep a small gift icon button immediately beside the chat/send controls; do not place a large floating gift purchase banner over the room.

On opening, fetch `/api/public/v1/rooms?roomId=…`, remember `eventCursor`, then join the private `room:<roomId>` channel. Call `/rooms/action` with `join`; renew with `heartbeat` every 30 seconds; call `leave` on exit. Viewer counts are distinct active non-host users with server-owned 60-second leases. Reconnect by refetching room state and events; never locally add to the displayed count.

Errors: signed-out users must sign in; banned users cannot enter; ended/unavailable rooms show an exit action. A connection indicator must distinguish disconnected/reconnecting from live. Do not silently substitute fabricated score or viewer numbers.

## 2. Host battle invitation and random matching

Only a verified host of a live room may initiate or answer. Administrator accounts cannot create a battle even if they also hold a host role.

- Invite another live host with `{ "action": "invite", "roomId": "…", "targetRoomId": "…" }` to `POST /pk-battles`.
- Random matching: send `{ "action": "queue_join", "roomId": "…" }`. Show “Finding a host…” and an icon-based cancel control, which sends `{ "action": "queue_leave" }`. Queue leases last 60 seconds; renew with `queue_join` every 30 seconds only while the host is deliberately waiting.
- A random match creates an invitation; it does **not** bypass the receiving host's consent. The joining host is the inviter, and the matched waiting host receives Accept / Decline.
- Incoming invitation sheet: inviter identity and level, battle time, lap time, booster state, expiry timer, Accept and Decline. Only the recipient may answer with `{ "action": "accept" | "decline", "battleId": "…" }`.
- Invitations expire after 60 seconds. Use `GET /pk-battles` as the host inbox, with a maximum of 20 recent battles and current queue state. Join private `host:<ownUserId>` for invitation notifications. Resolve the target live-room ID from the selected host's room context.
- Busy hosts cannot overlap invitations, countdowns, battles or victory laps. Show the server rejection; never force the other host into an ongoing battle.

Accepting produces server timestamps for a three-second countdown. Show large original numerals 3, 2, 1 over the room area, with a restrained sun-ray stroke animation. The server, not the phone, moves the phase to active. Repeated acceptance never restarts the timer.

## 3. Battle screen

```text
┌──────────────────────────────────┐
│ Host A [level]  5:00 Host B[level]│
│  ──────  361  ·  310  ─────────  │
│                                  │
│  Host A room     │   Host B room  │
│  content area   │   content area │
│                                  │
│  supporters A   │  supporters B  │
│   1  2  3       │   1  2  3      │
│ [level] User: message             │
│ [Write a message…] [send] [gift]  │
└──────────────────────────────────┘
```

Use an unframed paired content area with a thin center divider, not stacked decorative cards. Keep scores directly below host names so they remain readable when a gift animation is playing. The timer is centered and uses fixed-width digits to avoid layout shifts.

Read `GET /pk-battles?battleId=…` or the nested battle from the room response. Each participant has `user_id`, `room_id`, `name`, `level`, `badge_tier`, `score`, and `top_supporters`. `phase` is the authoritative lifecycle field; legacy `status` is compatibility data only.

The default active time is 300 seconds. Display time from `serverTime` and `ends_at`, correcting clock offset on refetch. At local zero show a short “Finalizing” state until server result arrives; do not decide a winner from cached scores. Gifts received during countdown or victory lap still transfer coins but add no battle points. A gift request explicitly naming a non-active battle is rejected.

## 4. Gift panel

The small gift icon opens a bottom sheet with a four-column grid when space permits, three columns on narrow screens, and a visible selected state. Gift tiles show original artwork, name and coin price. A compact wallet balance remains visible, with no purchase action in this stage. During a battle make the recipient explicit (host name and room) before sending.

Fetch authenticated `GET /gifts` for active gifts with `id`, `name`, `coin_cost`, `rarity`, `art_key`, `animation_type`. Send `POST /gifts/send` with `recipientId`, `roomId`, `giftId`, integer `quantity` and a newly generated UUID `idempotencyKey`; reuse that key for retries of the same intended send. Do not submit score, multiplier, sender ID or wallet amount. Wait for acknowledgement before changing the wallet; then refetch `/wallet` and `/me`.

Gift animation roles:

| Type | Original Kurd Tik treatment | Suggested presentation |
|---|---|---|
| `small` | Rose unfurls or a daf outline pulses once | A short lower-room acknowledgement above chat, about 1.5 seconds |
| `medium` | Newroz flame strokes or pomegranate seeds form a sun circle | A bounded center-room overlay, about 2.5 seconds, preserving names/scores/chat |
| `fullscreen` | Castle linework unfolds, or original sun flag cloth reveals | Full-room canvas, about 4 seconds, controls still usable and close available |

The backend assigns animation type per gift; administrators can edit it. The Android renderer owns animation assets and duration. For reduced motion, use a static artwork plus sender acknowledgement. Queue fullscreen animations, coalesce repeated small acknowledgements, and cap visible animation work; never replay an animation for duplicate `eventId`. No copied gift motion, audio or visual assets.

## 5. Chat with level badges

Messages include an author name, server level and badge tier. `/chat` returns `author.level`, `author.badgeTier` (and legacy `author.badge`); `/rooms` messages use `level` and `badge_tier`. Render the compact tier-colored shield and level immediately adjacent to the name, never as a separate large card. Bronze: levels 1–10; silver 11–20; gold 21–30; diamond 31–40; royal 41–50.

The app never computes or edits levels. Successful gift spending increments server lifetime sent coins and produces server level-up events. Receiving gifts and claiming test coins do not raise the sender level.

Send chat through `POST /chat` with `{ "roomId": "…", "action": "chat", "body": "…" }`. Server limits: one message per second, five per rolling ten seconds across rooms. A 429 keeps the unsent text and disables resend briefly. Muted users see a muted state; banned users lose access. The app cannot bypass these rules by changing rooms or opening multiple clients.

## 6. Top supporters

Show up to three supporter avatars or initials per host below the paired room area. Tapping opens a compact ranked list with name, level badge and server points. An empty list displays “No supporters yet.” Missing avatars use initials, not invented photos.

Ranking is generated on the server from successful scored gifts in this battle, grouped by sender **separately for each host**, ordered by points descending, with user ID as a deterministic tie-breaker. Booster points are included; countdown/lap gifts are excluded. Never sort client-authored totals or use lifetime spending as the battle rank.

The optional booster applies x3 to the **first scored gift received by each host**, once per host per battle. It multiplies points only, never the charged coin amount or host wallet credit. Default is off. Settings are snapshotted when inviting, so an administrator change does not rewrite an existing battle's rules.

## 7. Victory lap

At the scoring deadline the server freezes the score and stores `result: winner | draw` and `winner_id`. `phase` becomes `victory_lap`, with `victory_ends_at`.

Default lap: 60 seconds. Winner view: teal sun crest beside the winning host, restrained original confetti line strokes, fixed final scores and supporter acknowledgements. Draw view: balanced twin sun outline and “Draw,” no invented winner. Chat and gifting remain available, but gifts no longer affect battle scores or supporter ranking. Keep the gift button adjacent to chat.

At `battle_ended`, remove the paired battle overlay and return each host to their room. Hosts remain busy until the lap ends, unless an administrator stops it. Admin Stop before scoring ends awards no premature winner; stopping an already-decided lap preserves the stored winner/draw and ends the presentation early.

## Authenticated API and event contract

All paths below are under `/api/public/v1`; every handler validates the caller's bearer token. The public prefix is not anonymous access.

| Method/path | Purpose |
|---|---|
| `POST /rooms` | Verified host creates a live room |
| `GET /rooms?roomId=…` | Room, viewer count, current/recent battle, chat, server time, event cursor |
| `POST /rooms/action` | Join, heartbeat, leave, chat |
| `POST /pk-battles` | Discriminated host actions: invite, accept, decline, queue_join, queue_leave |
| `GET /pk-battles` | Own host invitation/battle inbox and queue state |
| `GET /pk-battles?battleId=…` | Battle phase/timestamps, server scores/result, top three supporters per host |
| `GET /gifts` | Active gift catalog and animation types |
| `POST /gifts/send` | Atomic gift charge, transfer and applicable server score |
| `GET /rooms/events?roomId=…&after=…` | Up to 100 safe ordered events after cursor; `nextCursor` |
| `GET /me`, `GET /wallet` | Own profile/level and wallet |
| `GET /chat?roomId=…` | Level- and tier-enriched chat history |

Join `room:<id>`, `battle:<id>`, or own `host:<userId>` with Realtime **private** channels and a verified bearer session. Register listeners once and remove channels on exit. No client broadcasts or row subscriptions for financial/scoring tables. The server broadcasts these named, **data-free** events:

| Event | Action |
|---|---|
| `battle_invited` | Refetch own inbox / room; show recipient consent sheet |
| `battle_accepted` | Refetch timestamps; show 3-second countdown |
| `battle_started` | Refetch phase; show active timer |
| `score_updated` | Debounced battle refetch |
| `supporters_updated` | Same debounced refetch, render server ranks |
| `victory_lap_started` | Refetch frozen scores, result and lap deadline |
| `battle_ended` | Refetch; remove battle overlay |
| `gift_sent` | Fetch room events after cursor; render safe gift animation |
| `battle_declined`, `battle_expired` | Dismiss consent/countdown state and return to room |
| `changed` | Existing chat/viewer/admin doorbell; refetch matching view |

`gift_sent` is delivered to every authorized client subscribed to that room. The room-event response contains safe presentation payloads: `eventId`, `senderId`, `senderName`, `level`, `badgeTier`, `giftName`, `artKey`, `animationType`, `quantity`. It never includes wallet rows, payment data or client-editable scores. Other lifecycle event payloads are empty; use their `battle_id` and authoritative snapshots.

Debounce bursts (about 150ms), fetch subsequent pages while a full 100-event page is returned, and persist the event cursor per open room. Initial room entry starts at `eventCursor` so historical gifts do not replay. On reconnect, refetch snapshot and fetch missed events using the old cursor; deduplicate gift UUIDs. If returning much later, reconcile state without replaying stale animations. Realtime delivery is not a durable command acknowledgement and events are not guaranteed to arrive in UI order. Server stage deadlines remain authoritative even with no connected phone.

Admin web pages never offer host invitation or creation controls. Battles are view/Stop only; the existing Settings page contains only the requested battle duration, victory-lap duration and first-gift booster controls.