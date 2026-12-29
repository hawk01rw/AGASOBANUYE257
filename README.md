# INDUNDIFILMS

Streaming site for translated films and series, with member accounts, VIP membership and individually sold titles.
Payments are approved by hand (WhatsApp / Mobile Money).

## How it fits together

| Part | Where |
|---|---|
| Public pages | `*.html`, `css/`, `js/` |
| Admin Studio | `admin/` (sign in at `/admin/login`), styled by `css/admin.css` |
| Hosting | Cloudflare Worker: `worker.js`, `wrangler.jsonc`, `_headers` |
| Database, sign-in, private video | Supabase: see `supabase/README.md` |
| Posters and backdrops | ImageKit |
| Film details | TMDB, through the functions in `supabase/functions/` |

The site's logo is `assets/indundi-official-logo.svg`.

## Settings

Worker variables (public values; `worker.js` has defaults): `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
`IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_URL_ENDPOINT`.

Supabase function secrets (private, never commit them): `IMAGEKIT_PRIVATE_KEY`, `TMDB_API_READ_ACCESS_TOKEN`.

If you change the Supabase project, also update the addresses in the content security policy in `worker.js` and `_headers`.

## Checks

```bash
node scripts/check-site.mjs   # syntax, links and required safeguards
node scripts/smoke.mjs        # every page in a browser (install steps are in the file)
```

Both run on GitHub for every push to `main`. Neither one tests real sign-in, payments or playback.

## New domain

```bash
node scripts/set-domain.mjs https://your-domain
```

Then: add the domain to the Worker in Cloudflare, redeploy the Supabase functions
(`imagekit-auth`, `tmdb-search`, `tmdb-public-details`), and set the Site URL and redirect URLs in Supabase Auth.

## Content

Only publish titles you have permission to distribute. Record that permission under **Admin Studio → Rights**.
