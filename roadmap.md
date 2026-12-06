# Phase 3 — Kurd Tik
- [x] Server-owned two-host battles, five-minute default, gift scores and timed winner.
- [x] Private Realtime score, chat and viewer updates.
- [x] Admin mute/ban and chat spam protection (approved: one message/second and five/ten seconds).
- [x] Real Live Rooms and PK Battles admin pages with battle stop controls.
- [x] Test server rules and real authenticated flows; report and stop without video or payments.

# Normal-user testing
- [x] Restrict admin access to the confirmed Outlook account and preserve Gmail as normal user.
- [x] Add /test-user with email/Google access, profile, wallet, level and secure test gifting.
- [x] Verify normal-user gifting and denied admin access.
- [x] Add approved 100 one-time test coins with retry-safe wallet and ledger updates.

# Phase 3 correction
- [x] Remove administrator battle creation; keep view/stop and requested battle settings.
- [x] Host invite/accept/decline and random matching, server countdown, scoring, victory lap and automatic ending.
- [x] Top-three supporters, optional first-gift booster, gift animation types and authenticated named Realtime events.
- [x] Android UI specification with original Kurd Tik design.
- [x] Test real host/API flow and admin safeguards, document results, then stop without video/payments.

# Main login correction
- [x] Compact and center main login/signup for mobile and short screens.
- [x] Allow everyone to sign up/sign in at / and /auth; keep verified admin login separate at /admin-login.
- [x] Verify normal-user login and admin-only routing remain correct.

# Master project assessment
- [x] Review the supplied concept against the existing implementation without changing app behavior.
- [x] Verify official media, Android, billing and UK safety references; calculate capacity and cost scenarios.
- [x] Deliver a Sorani A–U architecture assessment and phased roadmap, distinguishing proposals from implemented features.

# Approved roadmap implementation
- [x] Audit all application modules, migrations, authentication, integrations and current tests before implementation.
- [x] Add profiles/social/report/notification/history APIs and normal-user web screens; database workflows and normal-user access verified.
- [x] Add recovery, avatar storage, tombstoned account closure and session/cache clearing; email delivery and avatar upload not release-tested.
- [x] Add real role-checked admin reports, counts, audit, ledger and coin-package controls; signed-in admin browser checks remain unverified.
- [x] Add fail-closed media tokens, signed lifecycle callbacks and logical room termination; provider-side disconnection remains gated on provider setup.
- [x] Add Sorani-first RTL, English/Arabic selection and OpenAPI/Android handoff; localization is partial, not a full translation certificate.
- [x] Run security/database/API/browser checks and record A–J results in docs/ADVANCED_LIVE_VERIFICATION.md.
- [x] Add advanced LIVE foundations: profile previews preserving room state, likes without PK points, scoped moderation, chat settings and explicit guest consent.
- [x] Preserve the current coin economy as explicitly confirmed by the user for now; document recycling risk before production payments.
- [ ] Native Android client and device tests — blocked on a separate Android development environment.
- [ ] Live media provisioning and load tests — blocked on media-provider credentials, approved usage budget and native playback.
- [ ] Play Billing and production rollout — blocked on the native client, Play configuration and legal/safety approval.
- [ ] Provider-side room/guest/ban termination, token refresh, two-room PK video and playback tests — blocked on media-provider setup and devices.
- [ ] Production email delivery, admin browser access, full translation/device/accessibility review and security/load approval — not verified; external services/account access required before release.

# Kurd Tik 2.0 — TikTok-class member app
- [x] New design system: night canvas, Kurdish-sun gradient brand, logo/PWA manifest, RTL-first layout, desktop side rail + mobile tab bar.
- [x] Vertical For You / Following video feed: autoplay, double-tap like, comments sheet with replies, saves, share sheet, progress scrubbing, keyboard navigation, LIVE cards interleaved.
- [x] Upload studio: file upload with progress, in-browser camera recording, cover frame, caption with #hashtags/@mentions, privacy and comment controls.
- [x] Discover (trending hashtags, LIVE now, suggested creators, trending videos, search tabs, hashtag pages), LIVE directory, redesigned profile (stats, video/liked/saved grids), inbox filters, wallet card, settings.
- [x] Full-screen LIVE room: overlay chat, PK bar with top supporters, floating hearts, gift drawer with quantities and full-screen gift animations.
- [ ] Apply `docs/LOVABLE_SHORT_VIDEO_SETUP.md` in Lovable (tables, counters, RLS, `videos` storage bucket) — required before short videos can be posted.
