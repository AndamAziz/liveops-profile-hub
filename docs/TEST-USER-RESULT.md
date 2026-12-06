# Normal-user test page

- `/test-user` offers email signup/sign-in and the existing Google sign-in provider. Email signup requests confirmation and returns to this page.
- Only the confirmed Outlook administrator can receive or exercise an administrator role. The named Gmail account has only its normal-user role; an attempted admin assignment was denied in the security test.
- Confirmed normal users can claim 100 test coins once. Concurrent retries yielded one 100-coin ledger entry, without changing lifetime sent coins or level.
- A persistent isolated normal-user account signed in through the actual email form, claimed 100 coins, and sent one Pomegranate to the seeded Kurd Tik Test Room through the UI.
- Verified wallet: 100 → 0; level: 1 → 2; total sent: 100. Transaction: `6538e76a-1c67-4dcd-a233-70461ad807b3`.
- Reload preserved the balance, level, and claimed state. Visiting `/admin/gifts` as that normal user redirected to the denied-access sign-in page. Sign-out removed the account from the page.
- Verified the current 840×595 viewport and 390×844 mobile viewport without horizontal overflow; no browser runtime errors.
- All 30 targeted database, security, level and routing tests passed. Email confirmation delivery and external Google OAuth were not executed in this check.
- Test accounts and append-only financial evidence remain; the test room stays available for the user's testing. No payments or live video were added.