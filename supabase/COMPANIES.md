# Company spaces

A company space lets an employer run the challenge for its people: a
members-only board at `/co/<slug>` with a company leaderboard, an optional
department battle, a company goal, and an aggregate-only report for the
company's admins. Employees still appear on the public national and state
boards under their generated handle. Nothing personal is stored beyond what
the app already stores.

Schema and RPCs: `migrations/20261211120000_company_spaces.sql`.

## Turning it on

1. Apply the migration (staging first, then production), then regenerate
   types with `npm run db:types`. The hand-written entries for the new RPCs
   in `src/lib/database.generated.ts` should come back unchanged.
2. Set `NEXT_PUBLIC_ENABLE_COMPANY_SPACES=true` in Vercel and redeploy.
3. Create the company and its email domain (SQL editor, as `postgres`):

   ```sql
   insert into public.organizations (slug, name, tagline, accent_color)
   values ('acme', 'Acme', 'Acme lifts together', '#0055AA');

   insert into public.org_domains (domain, org_id)
   select 'acme.com', id from public.organizations where slug = 'acme';
   ```

   Optional: `logo_url` must be an `https://` URL.

4. Make the company's contact an owner once they have signed in once:

   ```sql
   update public.org_members m
   set role = 'owner', joined_via = 'manual'
   from public.organizations o, auth.users u
   where o.slug = 'acme' and m.org_id = o.id
     and u.id = m.user_id and lower(u.email) = lower('<their work email>');
   ```

   If they have not been auto-joined yet, insert the `org_members` row with
   `role = 'owner'` instead.

People join automatically the first time they open the dashboard or the
company page with a **confirmed** email on the company's domain. Unconfirmed
addresses never join.

## Sign in with Microsoft

Most companies run Microsoft 365. Their employees usually cannot approve
third-party apps, so IT grants admin consent once for the whole company.

1. Microsoft Entra admin center → App registrations → New registration.
   - Supported account types: accounts in any organizational directory
     (multitenant), so other companies can use the same app later.
   - Redirect URI (Web): `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Certificates & secrets → new client secret. Copy the value.
3. Token configuration → add the optional `xms_edov` claim to the ID token
   (lets Supabase confirm the email is verified), and the `email` claim.
4. Supabase dashboard → Authentication → Providers → Azure: enable it, paste
   the Application (client) ID and the secret. Leave the tenant URL blank for
   a multitenant app.
5. Send the company's IT team the admin consent link:
   `https://login.microsoftonline.com/<their-tenant-id-or-domain>/adminconsent?client_id=<client-id>`.
   The app asks only for sign-in and email (`openid email profile`).
6. Set `NEXT_PUBLIC_ENABLE_MICROSOFT_SIGNIN=true` in Vercel and redeploy.

Microsoft returns the person's name. Supabase keeps it inside `auth.users`
metadata (as it does for Google); the app never copies it into `profiles`,
and the public handle stays the generated one.

## Email codes

`templates/magic-link.html` now carries a one-time code next to the link, and
`/login` and `/signup` show a code box after sending. A code survives link
scanners in work inboxes that open one-time links before the person does.
Paste the updated template into Supabase → Authentication → Email Templates →
Magic Link. It does not help when a company's mail filter blocks the email
outright: for that, ask IT to allowlist the sending domain, or use Microsoft
sign-in.

## SAML (later)

On the Pro plan Supabase also supports SAML (`supabase sso add --type saml
--domains <domain>`). SAML accounts are never linked to an existing account
with the same email, so prefer Microsoft sign-in unless a company's IT
requires SAML. Auto-join works the same either way.
