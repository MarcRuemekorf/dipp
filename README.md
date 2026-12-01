# Dipp

Wishlists that watch prices for you. Paste a product link from any shop, set a target price or a percentage drop, and get an email when it happens.

## Stack

| Concern         | Choice                                                                                |
| --------------- | ------------------------------------------------------------------------------------- |
| App             | Next.js 16 (App Router, Cache Components) · TypeScript strict · pnpm                  |
| UI              | Tailwind CSS v4 (tokens in `app/globals.css`) · shadcn/ui on Radix · Recharts · Geist |
| Data & auth     | Supabase Postgres + Auth (magic links) with row-level security                        |
| Background jobs | Trigger.dev: price checks every 6 h, daily digest at 09:00 (Europe/Amsterdam)         |
| Email           | Resend + React Email                                                                  |
| Quality         | ESLint · Prettier · Vitest · Playwright                                               |

Everything runs on free tiers (Vercel Hobby, Supabase Free, Trigger.dev Free, Resend Free).

## How it fits together

```
proxy.ts                 refreshes the Supabase session, redirects signed-out users
app/(app)/…              pages; each streams user data behind <Suspense>
app/actions.ts           Server Actions (all mutations, validated with Zod)
lib/data.ts              data access layer (user's RLS-scoped client only)
lib/pricing/             layer 1: fetch + cheerio (JSON-LD, og/product meta), robots.txt,
                         per-shop rate limit; layer 2: Browserless if BROWSERLESS_TOKEN is set
lib/alerts/evaluate.ts   when an alert fires, and when it re-arms
lib/checks/              one product check: price point → alerts → notifications → email
trigger/                 Trigger.dev tasks (schedule + per-product runs)
emails/                  React Email templates
supabase/migrations/     schema + RLS
```

**Shared price history.** A `products` row exists once per normalized URL; `items` link a user's wishlist to it with the price at the time it was added. Each product is checked once per run no matter how many people track it, and each user's chart starts at their own `added_at`.

**Alerts don't spam.** An alert fires the first time its condition holds, again only if the price drops further, and re-arms once the price goes back above the trigger price.

**Polite scraping.** `robots.txt` is honoured, requests identify as `DippPriceBot`, and Trigger.dev runs at most one check per shop at a time (`concurrencyKey` = hostname). Products that fail 10 checks in a row are skipped.

## Local development

Requires Node 24+, pnpm (`mise install` picks the pinned version) and Docker.

```bash
pnpm install
pnpm db:start          # local Supabase in Docker; prints the keys
cp .env.example .env.local   # fill in the two Supabase keys from the output above
pnpm dev               # http://localhost:3100
```

Sign-in emails go to Mailpit at http://127.0.0.1:54324. Without `RESEND_API_KEY`, alert emails are logged to the console instead of sent. Supabase Studio is at http://127.0.0.1:54323.

| Command                        | What it does                                          |
| ------------------------------ | ----------------------------------------------------- |
| `pnpm test`                    | unit tests (price parsing, alert evaluation, …)       |
| `pnpm test:e2e`                | Playwright: sign in, add item, set alert, it triggers |
| `pnpm db:reset`                | rebuild the local DB from migrations                  |
| `pnpm db:types`                | regenerate `lib/supabase/database.types.ts`           |
| `pnpm trigger:dev`             | run the Trigger.dev tasks against your local app      |
| `pnpm email:dev`               | preview email templates on port 3001                  |
| `pnpm lint` / `pnpm typecheck` |                                                       |

The app runs on port **3100** so it doesn't clash with other projects on 3000.

## Deploying (one-time setup)

1. **Supabase**: create a project, then `pnpm exec supabase link` and `pnpm exec supabase db push`. Under Auth → URL configuration set the site URL to your Vercel domain and add `https://<domain>/auth/callback` as a redirect URL. Under Auth → SMTP, use Resend's SMTP so magic links aren't capped by the built-in mailer (≈2/hour).
2. **Resend**: verify a sending domain, create an API key.
3. **Vercel**: import the GitHub repo and set `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`.
4. **Trigger.dev**: create a project and set `TRIGGER_PROJECT_REF` locally. In the Trigger.dev dashboard (production environment) add `NEXT_PUBLIC_SITE_URL` (your production URL, used in email links), `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `EMAIL_FROM` and optionally `BROWSERLESS_TOKEN`. Then run `pnpm trigger:deploy`.

## Notes

- `cn` comes from `@/lib/utils`, configured with the design tokens' font sizes. Components added later with `shadcn add` import `cn` from the `cn` package directly; change that import to `@/lib/utils`, otherwise `text-body` will swallow text colours.
- Layer 3 (affiliate feeds such as Awin or TradeTracker) is not built yet; it slots in before layer 1 in `lib/pricing/fetch-product.ts`.
