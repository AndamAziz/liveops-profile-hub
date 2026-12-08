<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Keep all admin pages under the authenticated admin layout, with a verified server role check before rendering; route guards alone are not an API security boundary.
- Android uses first-party JSON server routes under `/api/public/v1`; validate its bearer session in every handler, since this prefix bypasses hosting authentication.
- Gift changes use a service-only PostgreSQL RPC called after verified caller identity; one transaction owns wallet locks, ledger, idempotency, and PK scoring.
- Operational admin pages include role-checked report, audit, ledger, analytics, integration and coin-package views; real payments and configured video remain externally gated so the interface never fabricates broadcasts or receipts.
- Levels are generated in PostgreSQL from lifetime sent coins (level_threshold: going from level k to k+1 costs rate·k² with rate 100/200/400/800/1600 per ten-level band; mirrored in src/lib/levels.ts); an insert trigger on gift transactions owns total increments and append-only per-level events, preserving atomicity and retry safety.
- Admin lists use paginated authenticated server functions with a role-checking middleware and route-fed Query caches; the only admin wallet write is the audited, key-idempotent admin_grant_coins credit (ledger reason admin_grant).
- Reuse the level badge and chat message components for author presentation; client badge grouping never computes or mutates a user level.
- Kurdish gift artwork is original local SVG line art selected by a validated art key; gift hiding preserves financial history.
- Big video gifts (art keys `big_lion`, `lion_family`, `romantic_dance`, `big_wolf`, `red_dino`, `dragon`, `boss`) play a licensed clip with its own sound from /public/gifts/video over the whole LIVE, see-through (about 68% opacity, no dark backdrop) so the LIVE and its comments stay faintly visible (VideoGiftScene, queued with other scenes, preloaded after joining, muted when gift sounds are off); clips are made with scripts/gift-video.sh (plain portrait MP4, or side-by-side colour|alpha MP4 drawn through WebGL), and a key only switches to video once its `shipped` flag is set in src/lib/video-gifts.ts. Never ship stock footage whose licence is personal-only (e.g. Mixkit "Restricted").

- Host invitations/acceptance and random matching serialize with scoring in PostgreSQL; self-removing SQL-only stage jobs own countdown, scoring deadline and victory-lap ending without connected clients.
- Realtime uses data-free private room/battle/admin broadcasts and debounced authenticated refetches; never broadcast financial rows or client-authored scores.
- Chat and moderation share a per-user transaction lock; approved rolling message limits are checked in PostgreSQL, not worker memory.
- Viewer counts use distinct active non-host users with 60-second leases and 30-second client heartbeats/refetches, so abandoned sessions expire without trusting client counts.
- Enforce the allowed administrator identity in PostgreSQL role assignment and role reads, so stale roles cannot grant access.
- The public /test-user surface uses inline sign-in and authenticated account/gift functions; test gifts resolve the seeded room host server-side and reuse the atomic gift RPC.
- Safe gift presentation events persist behind room access rules; named private data-free broadcasts notify clients to fetch cursored events and authoritative battle/supporter snapshots.
- Battle settings are snapshotted on invitation; optional first-gift multipliers affect score points only, while supporter ranks derive from immutable scored gifts per receiving host.
- Main / and /auth render shared normal-user login/signup; /admin-login is an unlisted noindex entry with verified role checks, while all admin data/functions remain protected independently.
- Community reads use service-only caller-verified RPC projections rather than broadening private profile RLS, so discovery never exposes email, balances or role rows.
- Account closure tombstones profiles and retries auth/storage cleanup while preserving immutable financial evidence; never claim closure deletes all retained personal history.
- Room moderation and guest consent are room-scoped service-only operations; moderator assignments never create administrative or wallet authority.
- Media discovery requires a verified host media callback: the host joining the media room (participant_joined) or publishing a track lists the LIVE, so a LIVE with mic and camera off is still listed and followers are notified; WebCrypto token/webhook helpers fail closed without provider configuration, keeping logical room status separate from broadcast status.
- Public OpenAPI derives input schemas from the same validators used by the first-party Android handlers, preventing contract drift.
- Comment toggling and PK opponent mute are moderator room_control actions; opponent mute is a per-room flag that silences playback only (never a broadcast); either host's switch silences both rooms of the connection (muted_by_opponent).
- Displayed levels are `greatest(earned level, admin level_grant)`; levels above 50 are honorary only. Blue ticks (`profiles.verified`) and grants change only through audited admin_community_action, and clients read verified ids from a service-only RPC.
- Unlimited wallets (the owner) never fail a gift: process_gift first mints only the shortfall as an owner_mint ledger row, so wallet balances always equal their ledger sums.
- LIVE reports (coins received, gifts, likes, distinct/peak viewers, comments, new followers) come from service-only caller-verified RPCs `live_room_report` (host or admin) and `my_live_reports`; hosts land on /live-report/$roomId after ending a LIVE, and Settings shows the wallet balance plus recent reports.
- Viewer rankings come from the service-only caller-verified RPC `room_viewer_ranking` (active viewers ranked by coins sent in that room); a room whose status is ended (or no longer accessible) is replaced for everyone by the RoomEnded screen, which unmounts media and sheets and sends viewers back to /live.
- Sign-out is device-local (`scope: "local"`), and the authenticated route keeps a stored session on network errors; only a rejected session returns to /auth. PK MVP appears only after a match (winning side's top supporter).
- A LIVE stage keeps one media connection per room: seat approve/accept/leave/kick/mute change that connection's publish permission server-side, the client only toggles its tracks; a hidden phone tab mutes the camera and keeps the connection. Gift taps are sent optimistically in the background with one idempotency key per tap: the gift panel follows TikTok: a tap selects a gift and gives it a Send button, Send sends it, and gifts under COMBO_MAX_COINS (not video gifts) then show a round Combo button whose ring counts down COMBO_MS, one more gift per tap, after which the panel closes, and the sender's own banner/scene/sound shows at once while the server's copy of that gift_sent event is skipped (a per-art-key counter, released when a tap fails).
- A host may give up a running PK match (pk_host_action `forfeit`, countdown/active only): the other host becomes winner with result `forfeit` and a normal victory lap; ending a LIVE mid-match forfeits it the same way. Battle snapshots carry each host's lifetime `wins` (results `winner`/`forfeit`), shown small in their own corner.
- LIVE chat replies are plain-text `@username` mentions (tap a comment to reply); clients highlight mentions and mark comments that mention the viewer, so Android stays compatible without a schema change.
- The LIVE and PK video area is a tap-to-like surface: the host's big stage picture is not a button (their profile opens from the header or name label); guests' pictures stay tappable. Private accounts (`profiles.private_account`, set via service-only `set_private_account`) stay discoverable, but their videos are filtered server-side (hidePrivate in videos.server.ts) for non-followers; the user grid then returns `private: true`.
- An admin coin top-up (admin_grant_coins) also inserts a `coins_received` notification in the same transaction ("+N coins · balance M"); the client shows it as a coin notice that opens /wallet and refreshes the wallet balance (Settings balance refetches on open and every 30s).
- Level-ups from a LIVE gift are announced to the whole room: emit_gift_event adds a `level_up` live event (from/to levels and tiers, from level_up_events) after the gift; clients show a LEVEL UP card (bigger rays when the badge colour changes) plus a chat line, queued one after another.
- A tab opened before a deploy reloads itself once (30s guard) when a previous build page file fails to load (vite:preloadError or a module-load error in the root error boundary); deploy.sh keeps the previous build assets next to the new ones.
- Tapping any `.level-badge[data-level]` opens the lazy level guide sheet through one document capture listener (LevelInfoHost in __root), so badges inside buttons or the LIVE like surface never trigger their parent. Golden levels above 50 are owner-only: admin_community_action rejects level grants above 50 unless the target holds the admin role.
- `android/` is the version-1 Android app: a Java WebView shell of https://tik.andam.uk (camera/mic granted only to that origin after Android runtime permission, file chooser, fullscreen video, other hosts open externally). Its release keystore and keystore.properties are git-ignored and kept by the owner; raise versionCode for every release.
- LIVE gift banners are slim one-line pills (small sender avatar, name, "sent <gift>", gift art, "x N" outside the pill); gift_sent live events carry `senderAvatar` (additive) from emit_gift_event.
- Tapping a LIVE comment opens CommentMenu (reply, translate, +1 copy to send, manage for moderators, report with preset reasons via community `report`). Translation is the authenticated `translate` server function into the device language (navigator.languages): Google Cloud Translation when GOOGLE_TRANSLATE_API_KEY is set on the server, otherwise Google's public web endpoint as a best-effort fallback; results are cached in memory and limited to 40 per user per minute.
- Share and copy go through src/lib/share.ts: the Android app (1.0.1+) exposes `window.KurdTikNative` (share sheet, clipboard) and fixes WebView text zoom at 100%; browsers use the Web Share / Clipboard APIs with a textarea copy fallback.
- Hosts may set a LIVE background picture (`live_rooms.background_url`, via room_engage kind `background`, host-only and limited to their own profile-avatars folder URL by a check constraint); room_presentation returns it and the host tile shows it sharp behind them while the camera is off. Pictures are shrunk client-side (≤1280 px WebP/JPEG) and the last choice is remembered on the Go LIVE page.
- The LIVE room has no clear-screen button: a horizontal swipe on the room (not starting in an input or `[data-no-swipe]`) clears comments and controls when it goes right and brings them back when it goes left.
- Live background pictures are named `live-bg-<time>` in the host's avatar folder; after each change only the picture on air is kept (client cleanup plus a server cleanup in the engage handler). The picker's file input sits inside a <label> with `accept="image/*"`, and the Android shell (1.0.2+) builds its own picker intent with every accepted MIME type, because WebView's createIntent only honours the first. Choosing a picture turns the host camera off (Room controls) or picks Voice only (Go LIVE), since it only shows while the camera is off.
- A pinned LIVE comment lasts 25 seconds (room_control `pin_message`) and renders as the sticky first line of the chat, above the welcome line, in every layout.
- LIVE chat follows TikTok's quiet style: joined/liked/shared lines sit behind a round grey icon in muted text (liked appears once per viewer, on the first like), room moderators get a small ShieldUser mark after their name instead of a text pill, the Host tag is a soft grey pill, and floating like hearts are always TikTok red.
- Following/Followers open FollowListSheet (kt/follow-list.tsx): tabs, newest follows first (community_snapshot orders follow lists by follow time), 25 per page with auto-load, 15s refresh while open; each person carries additive `follows_you` and `live_room_id`, giving Friends / Follow back / Following buttons and a LIVE ring that opens the room.
- When the microphone cannot start (blocked, missing, in use, or a prompt left unanswered for 10s) the stage shows the publisher a "Your microphone is off" warning (the LIVE stays listed, viewers just cannot hear) with the reason and Try again, instead of failing silently.
- Guests on the mic may set their own background picture too: `live_seats.background_url` (same URL check), set through room_engage kind `background` (host → room, active seat → that seat), returned as seat `background` by room_extras; a guest taps their own tile to open the "My seat" sheet (picture, camera, microphone).
- The story bar (Inbox and LIVE pages) puts people you follow who are on a LIVE first: the service-only caller-verified RPC `following_live` (stories op `live`, 20s refresh) returns followed users hosting a listed LIVE or holding an active guest seat in someone else's; guests get a red ring and a mic + LIVE badge, and tapping opens that room.
- The start page `/` (which the Android app always opens) reads the locally stored session first and goes straight to /home when one exists, showing only a spinner meanwhile; the sign-in form appears only without a stored session, and a network failure while confirming it never clears the shown account (only 401/403 do). GiftPanel select/Send/Combo is covered by src/test/gift-panel.test.tsx; before the wallet has loaded, a tap is left to the server's balance check.
- The project is no longer connected to Lovable: the owner moved it to GitHub with their own Supabase project (dotovfwpbwjtddbokjua), so schema changes are applied there directly as Supabase migrations; the Lovable block at the top is historical.
- One LIVE per account: create_live_room refuses a second LIVE, and the media server keeps one connection per account in a room, so a host's other device must never join its own LIVE silently (that takes the stream). src/lib/live-device.ts remembers which LIVEs this device started; on any other device the room page and Go LIVE show LiveElsewhere ("End it there and go LIVE here" ends the room, then Go LIVE), and feed previews never connect to the viewer's own LIVE.
- When a LIVE ends (any path: the status leaves 'live'), the trigger settle_host_share moves 15% (rounded down) of the gift coins each mic guest received in that LIVE, from viewers only (the host's own gifts to guests are excluded), from the guest's wallet to the host's: capped at the guest's balance (coins already spent cannot be taken back; the owner's unlimited wallet mints the shortfall), once per LIVE via live_host_shares, with ledger reasons host_share_paid/host_share_received, a host_share notification for each guest, a coins_received one for the host, and guest_share on live_room_report. A settlement error is logged (audit host_share.failed) and never blocks the ending.
- LIVE chat keeps one gift line per person and gift (src/lib/chat-feed.ts mergeFeed): a repeat raises that line's count and moves it to the bottom.
- LIVE stage layouts (`live_rooms.stage_layout`, src/lib/stage-layout.ts): `full` (host only; a guest still sees their own tile), `panel` (guests in a side column), `roundtable` (guests as small circles down both sides) keep the host full screen; `fixed` (equal 3-column grid), `grid` (side by side: host and first guest large) and `spotlight` (host wide on top) are tiled with the chat below. room_engage kind `layout` and the check constraint accept exactly these six; the host picks one in the Guests sheet. A host filling the stage shows only the soft backdrop, never an avatar circle.
- Go LIVE marks `kt-countdown:<roomId>` in sessionStorage; the room page shows the host a 3-2-1 countdown once (LiveCountdown), and the connecting state is a quiet spinner without text.
- The Beauty switch (room Settings, while the camera is on; localStorage `kt-beauty`) applies a LiveKit TrackProcessor (src/lib/beauty.ts: the frame mixed with a downscaled soft copy through `lighten`) to the published camera; it needs canvas captureStream and never retries a failure in a loop.
