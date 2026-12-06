# Phase 3 correction — verification

## Real timed battle

Battle `23cb2061-c490-43a6-91dc-52b2db3f7ef6` was created by a verified host invitation, accepted by the other host, and ran without client finalization:

- Countdown: exactly **3 seconds**.
- Active battle: **300 seconds**, from `2026-12-06T05:39:01.009153Z` to `05:44:01.009153Z`.
- Victory lap: **60 seconds**, ending at `05:45:01.009153Z`.
- Stored ending: `05:45:01.012848Z` — about 4 milliseconds after the lap deadline.
- Result: **Host A won 361–310**. Scores froze during the victory lap.
- Booster enabled for this invitation only: each host's first 100-coin Pomegranate scored 300 points; later gifts scored their coin value. Coin charges/transfers were never multiplied.
- Host A top supporters: **300, 50, 10** points; the fourth supporter was excluded from the top-three list. Host B: **300, 10**.
- Gift retry reused the same transaction and did not repeat charge, score or gift event.
- A countdown gift transferred coins but added zero battle points. A victory-lap gift transferred coins without altering frozen scores; explicitly naming the non-active battle was rejected.
- The room subscriber observed all requested named events: `battle_invited`, `battle_accepted`, `battle_started`, `score_updated`, `supporters_updated`, `victory_lap_started`, `battle_ended`, plus `gift_sent`.

## Other checks

- Random matching produced a consent-required invitation; the recipient could decline. Self/outsider acceptance, non-host invites, overlapping battles, client timer/score overrides and administrator direct creation were rejected.
- Booster-off equal 1–1 scores yielded a draw with no winner. This separate draw test advanced its test-only deadline rather than waiting five minutes again.
- Unanswered invitation expiry, admin-only mute/ban, banned room-event access, chat rolling rate limits, viewer deduplication and denied client score/event/settings writes passed.
- GIF catalog API includes `animation_type` values `small`, `medium`, `fullscreen`; chat API includes server level and badge tier.
- Signed in as the sole confirmed Outlook administrator: PK Battles had no Create battle button, the room monitor displayed both top-supporter lists, and settings read/saved 300 seconds, 60 seconds and booster off. Gift animation editing read/saved Pomegranate's `medium` value.
- The actual admin Stop button changed a separate host invitation to `stopped`; the completed timed result read back through the admin page as Winner 361–310 and ended, with no remaining Stop button.
- Main `/` and `/auth` no longer show admin-only labels or links. A normal account signed in through the real email form and reached `/test-user`. Visiting admin pages redirected it to `/admin-login` with denied access.
- At 840×595, 390×844 and 360×640 the main login's Google button was visible without scrolling down to the form. Mobile admin battle/settings pages had no horizontal overflow. Browser checks observed no runtime errors.
- **52 checks passed:** 19 full corrected-battle tests, two additional expiry/moderation tests, and 31 existing security/level/role/routing regressions. No full suite was run a second time merely to repeat the six-minute clock.

## Delivery and limitations

`docs/ANDROID_UI_SPEC.md` describes the original Kurd Tik live room, host invite/matching, battle screen, gift panel adjacent to chat, tier badges, top supporters and victory lap, including secure API and event contracts. Native Android screen rendering and actual animation assets remain in the separate Android project; this work supplies their specification and backend data/events.

Test hosts' rooms were closed and default settings restored. Financial/event evidence remains append-only. Email confirmation delivery and external Google OAuth were not exercised in this request; existing Google sign-in integration is retained. No live video or payments were added.