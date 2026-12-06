# Kurd Tik — pre-implementation audit

Audited 2026-12-06 before this stage's application changes: application routes/components/hooks/server modules, migration history, generated client boundaries, configuration, tests, database policies and integration names. No secret values were read or printed.

## Genuine existing features
Email/Google authentication, sole-admin server role checks, profiles and wallet reads, atomic idempotent gifts, generated levels and per-level history, host invitations/matching, authoritative PK lifecycle/scoring/supporters, private data-free Realtime, chat limits, viewer leases, operational admin gift/user/wallet/room/battle/settings pages.

## Missing workflows
Social/profile editing/avatar uploads, user search/follow lists/blocking/reporting, notification center, password recovery/account deletion, discovery, wallet ledger/purchase history, report queue, analytics/audit/coin-package controls, Sorani-first localization, media token issuer/lifecycle and Android contracts.

## Findings to address
- Auth changes outside explicit sign-out buttons did not clear private caches.
- Banning a host did not terminate hosted rooms/battles.
- Logical rooms were labelled live without media verification; no host end-room action.
- Direct user RLS cannot support safe public profile joins; use narrowly projected verified server APIs, not broader private-profile reads.
- Gift/settings/battle mutations lacked consistent transactional audit rows.
- Test allowance uses the ordinary coin economy; current gift credit can be recycled. The user explicitly requested preserving this economy for now. Do not enable payments or claim anti-collusion readiness.
- Global PK/gift locking and sleeping SQL stage jobs are unverified at scale. Preserve correctness; load-test before any redesign or capacity claim.
- Existing security scan results were not all current. A clean historical scan is not a production security certification.

## Baseline actually executed
`bunx vitest run src/test/security-rules.test.ts src/test/app-routing.test.tsx src/test/phase2-rules.test.ts --maxWorkers=2`: **28 passed**, including real database level/catalog checks. No baseline media/payment/native Android tests exist.

## Integration audit
Lovable Cloud is active. Logo.dev publishable configuration exists; it does not provide media. Workspace connections are unrelated GitHub and Kurdish TTS and are not linked. No LiveKit, CDN, FCM or Play Billing credentials were configured. No legacy Edge Function implementation exists in this project; new HTTP work belongs in TanStack server routes.

## Implemented stage and evidence
See `docs/ADVANCED_LIVE_VERIFICATION.md` for A–J results and explicit remaining gaps. The pre-implementation findings above describe the original state, not a claim that the complete native/live-media product is now finished. The current economy remains unchanged and payments remain disabled.