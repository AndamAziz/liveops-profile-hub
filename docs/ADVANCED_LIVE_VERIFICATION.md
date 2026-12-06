# Kurd Tik — Advanced LIVE stage verification

Date: 2026-12-06 UTC. This stage adds real backend/web foundations. It does **not** finish the entire native Android/live-video/billing product.

## A. Implemented web experience
Sorani-first RTL web companion at `/home`, profiles, wallet/history, notifications, account settings, logical room and host studio; English/Arabic language selection. This is a companion, not an APK. Labels and operational error messages are not all translated. The logical test room explicitly says video is not connected and is excluded from discovery.

## B. Profile and social safety
Caller-verified profile/directory projection excludes private email, role and wallet rows. Own profile editing, own-folder avatar policy, follows, block removal of relationships, reports and notifications are implemented. Blocking/profile privacy tests passed. Profile edit validation requires a valid username; server rules verified, complete browser edit/upload acceptance remains unverified.

## C. Room interactions
Idempotent chat and likes, keyword/comment settings, room-local mute/block/hide/moderators, viewer lease snapshots and explicit invite/accept/reject/cancel/leave guest consent. Moderators have no financial or global admin privileges. Likes never add PK points. Tests cover unauthorized moderation, guest spoofing and message retry conflicts.

## D. Profile preview continuity
Browser check with a real existing test account opened a room profile modal, confirmed the media stage remained mounted, closed the modal and retained the room URL. This proves web component continuity only: no actual video stream existed, so uninterrupted playback is not certified. Mobile room at 390×844 had no horizontal overflow after layout correction. Sign-out returned to `/auth`.

## E. Gifts and PK regression
Preserved current gift economy by user request; no payments enabled. Real timed PK regression passed 3-second countdown, 300-second scoring, 60-second victory lap, immutable 361–310 winner, top three supporters, per-host x3 first scored gift, private events, retry safety and score-write denial. The original long run passed 42/45 tests; three late requests returned 401 when fixture sessions were invalidated by a concurrent browser sign-out. Test helper now reauthenticates only its known fixture on 401, without changing production checks. Reran those three cases: booster-off draw, admin Stop in countdown and expired invitation all passed. No claim of one single clean 45-test run.

## F. Account and access
Recovery pages, auth-event cache clearing, account closure tombstone, logical room/battle closure and auth/storage cleanup queue are implemented. Financial/audit/history records remain deliberately retained. Closure database tests passed; actual recovery email delivery and uploaded-avatar removal are not certified. Normal-user admin denial was browser-verified; a signed-in admin UI check was unavailable because the requesting editor had no matching auth identity. Sole-admin rules were not widened to bypass this.

## G. Admin operations
Real role-checked Reports, Audit Log, Transactions, Analytics, Coin Packages, Integrations and Account Cleanup pages alongside existing operations. Counts come from database rows, not invented traffic/capacity. Coin-package editing does not enable a payment checkout. Report status changes were audited in database tests. Integration screen shows names/presence, never secret values.

## H. Tests actually run
- Baseline: 28 tests passed before changes.
- Final community + security + routing run: **32 passed**, including 25 new tests with real database/API checks.
- Phase 2 + test-user + timed PK run: **42 passed, 3 failed from fixture session invalidation**; those 3 passed in targeted rerun after helper correction.
- **77 distinct tests verified across the final runs**, not a claimed single full-suite pass.
- Changed-module lint: zero errors, two development fast-refresh warnings. Preview log latest entry: build OK.
- OpenAPI endpoint returned HTTP 200. Signed-in room continuity, normal-user wallet/test gift, admin denial, RTL home, mobile login/room and sign-out checked. No live media/native/payment flow tested.

## I. Media foundations and limitations
Scoped 300-second server media grants and signature/digest/event-id webhook validation, browser media-stage integration and verified-media-only discovery are present. Missing provider credentials fail closed. No media project, egress/CDN or real broadcast was provisioned. Provider event format compatibility has not been checked with a real signed event. Logical room termination is implemented, but provider-side participant removal, guest revocation, token renewal and two-room PK media orchestration are release gaps. Do not treat this as a working live-video release.

## J. Remaining external work and release gates
1. Separate Kotlin/Compose Android repository, device tests and APK delivery; Lovable does not build a native APK.
2. Media-provider account/secrets/budget, real callback samples, forced disconnect/revocation, egress/CDN and media load tests.
3. Firebase/native push lifecycle and sender authorization; no FCM messages sent.
4. Play configuration, native billing and verified server receipts/refunds; no paid coin credit exists.
5. Recovery-email delivery, full translations/accessibility/device checks, signed-in admin acceptance, fresh security review and reviewed retention policy.
6. Capacity/cost evidence before any 50,000-viewer claim. Current coin recycling remains a known production-payment risk deliberately not changed in this stage.

Contracts and configuration checklist: `docs/ANDROID_INTEGRATION_HANDOFF.md` and `/api/public/v1/openapi.json`. Logo.dev references were not used as media credentials and no secret values were exposed.