# Private owner administration

DLA-Meet has one admin identity: the Supabase Auth account whose email exactly matches `OWNER_EMAIL`. The application has no public admin signup or invite flow. The owner email is checked on the server for admin pages and every admin API request.

## Configure the owner

1. In the Supabase Dashboard, create or invite the one account you will use to own DLA-Meet. Use a strong password and enable MFA for that account.
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `OWNER_EMAIL` to your Supabase project and the exact owner email. Set `DATABASE_URL` to the project's PostgreSQL connection string and set a long random `JWT_SECRET`.
4. Restart the Next.js dev server, then open `/admin/login` and sign in with that Supabase Auth account.
5. Do not add a public signup page or expose a Supabase secret/service-role key in the browser.

Supabase Auth validates the password and refreshes the session. DLA-Meet stores the returned access and refresh tokens in `HttpOnly` cookies, verifies the account with Supabase Auth, and grants admin access only to the configured owner email. Non-owner Supabase accounts cannot access the admin area.

## Grant plan access

Open **Plans & access** in the admin area. Choose **Community** (the free `starter` tier) or **Campus** (the paid `campus` tier) for an organization and save. This is a manual access grant; checkout, invoices, and recurring billing are not connected yet.

DLA-Meet remains open source under the MIT license. The free Community tier and self-hosting instructions remain available to everyone; owner-only controls apply to hosted organization plan assignments.
