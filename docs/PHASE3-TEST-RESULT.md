# Kurd Tik — Phase 3 verification

## Real timed battle

The isolated test battle `acb80971-2d13-4c36-9298-82c154bef9cd` ran for a real 60 seconds (the normal default is 300 seconds).

| Host | Gift points | Server result |
| --- | ---: | --- |
| Phase3 Host A | 300 | Winner |
| Phase3 Host B | 200 | — |

- The database completion job stored the winner automatically, without a client finish request, 0.009686 seconds after the deadline in this run. This is a test observation, not a production timing guarantee.
- The default 300-second duration and exactly two participants were also checked.
- The original 100-coin gift retry returned the same transaction, added no points, and deducted no extra coins. Four gifts in the timed battle spent 500 coins; Host A received 300 and Host B 200.
- A client score update and direct client finalization RPC were denied. A winner could not be awarded before the deadline. A late gift with the finished battle identifier was rejected.

## Realtime and admin checks

- A real authenticated private Realtime subscription received data-free events for chat, viewer join and a gift score update.
- Browser checks showed a join changing 0→1 viewer, a new chat message appearing, and leave changing 1→0, each within five seconds without refreshing.
- A gift sent to Host B appeared as 100 points while the admin watched Host A's room, within five seconds.
- Admin UI created and stopped battles; cancellation preserved scores and did not award a winner.
- Admin UI ban produced HTTP 403 for the viewer's next room read; lifting the ban restored HTTP 200. Mute enforcement was checked through the real chat API.
- Desktop and 390px phone checks showed real host names, scores, countdown and chat badges; the phone had no horizontal page overflow. No browser runtime errors were observed.

## Rules covered

Tests cover authenticated API access, host-only creation, two distinct rooms, overlapping battle rejection, five-minute default, server-resolved receiving-host scores, retry safety, denied client scores, early-finalization rejection, viewer join/leave deduplication, private broadcasts, one-message-per-second and five-per-ten-second spam limits across rooms, administrator-only moderation, mute, ban and lift-ban, and real deadline completion.

All 23 Phase 3 automated tests passed, including parallel chat serialization, 60-second abandoned-viewer expiry, and a tied 0–0 draw. Existing gift catalog, levels, security and navigation regression tests passed (27 tests): 50 passing tests total. New-code lint checks passed, and the preview reported build OK.

## Boundaries and retained evidence

No live video, payments, native Android screens or capacity/load claims were added. Logical room APIs and private Realtime contracts are documented for the separate Android client. Reports and Settings remain deferred.

Test accounts, battle results and append-only gift/ledger/moderation evidence are retained because financial history cannot be deleted. Temporary admin roles are removed and test rooms are ended after checks. No existing user records or wallet balances were changed.
