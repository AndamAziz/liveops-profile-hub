# Own Supabase project

The app now runs on the project's own Supabase project `dotovfwpbwjtddbokjua`
(`https://dotovfwpbwjtddbokjua.supabase.co`) instead of Lovable Cloud.

## What is already applied on the database

- All schema migrations `drizzle/migrations/0000`–`0017` (tables, RLS, RPCs, triggers, pg_cron battle jobs,
  realtime broadcast policy).
- The short-video schema from `docs/LOVABLE_SHORT_VIDEO_SETUP.md` (7 `video*` tables, counters, policies).
- Storage buckets: `videos` (public, 100 MB) and `profile-avatars` (public, 2 MB, PNG/JPEG/WebP), both with
  own-folder (`<user id>/…`) write policies.
- Trigger functions are not executable through the API (`EXECUTE` revoked from `anon`/`authenticated`).

## Environment

Public values live in `.env` (URL, publishable key, project id). The **secret** key is never committed:
set it in the hosting environment as

```
SUPABASE_SERVICE_ROLE_KEY=<sb_secret_… key from Supabase → Project Settings → API Keys>
```

Server code also reads `SUPABASE_URL` (already in `.env`).

## Dashboard steps (Supabase → Authentication)

1. **URL Configuration** → Site URL: the published app URL. Redirect URLs: add
   `https://<app-domain>/auth`, `https://<app-domain>/admin-login`, `https://<app-domain>/test-user`
   (and `http://localhost:*/**` for local development).
2. **Sign In / Providers → Google**: enable it and paste a Google OAuth client id/secret. In Google Cloud
   Console the authorised redirect URI is `https://dotovfwpbwjtddbokjua.supabase.co/auth/v1/callback`.
   Google sign-in now uses `supabase.auth.signInWithOAuth` (`src/lib/oauth.ts`), not Lovable Cloud auth.
3. **Email**: the built-in mailer is rate limited; configure custom SMTP for production, or disable
   "Confirm email" while testing.

## Administrator

The administrator identity is enforced in PostgreSQL. Sign up with the allowed admin email used in the
migrations; the role is granted to that identity only.

## Data

Accounts and data from the old Lovable Cloud database were not copied (no database or auth export access
there). The new project starts empty.
