# Kurd Tik — Phase 2 test result

**Result: PASS** — one real gift request using isolated test accounts, not the owner’s account.

| Check | Observed result |
| --- | --- |
| Gift | Pomegranate, quantity 1 |
| Cost | 100 coins |
| Sender level | 1 → 2 (bronze) |
| Lifetime sent coins | 0 → 100 |
| Sender wallet | 100 → 0 |
| Recipient wallet | 0 → 100 |
| Database event | Exactly one `level_up`, 1 → 2, 100 total coins |
| Retry same request | Same transaction ID, no extra debit or level event |
| Chat | Author shows bronze level 2 beside name |
| Admin Users | Level 2 and the level-up event read back through the UI |
| Admin Wallets | Correct balances; read-only |
| User-edited totals / level | Denied |
| User-edited wallet | Denied |
| Gift without sign-in | Denied (401) |
| Admin gift controls | Add, edit, hide and show passed; original prices restored |
| Layout | Desktop, 840×595 and 390×844 checked, no horizontal page overflow |
| Runtime errors | None observed |
| Automated tests | 27 passed across three test files |

Transaction: `770bbcc1-ad03-48c6-bfb3-15bb7f0e8998`.

Level thresholds: level L requires 100 × (L − 1)² lifetime coins, capped at level 50. No payments or live video were built.
