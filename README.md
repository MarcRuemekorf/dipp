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
| Hosting         | Google Cloud Run (europe-west4), deployed from GitHub Actions                         |
| Quality         | ESLint · Prettier · Vitest · Playwright                                               |

Everything runs on free tiers (Google Cloud Run, Supabase Free, Trigger.dev Free, Resend Free). Cloud Run needs a billing account with a card, so a budget alert guards against surprises.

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

## Deploying

Production runs at **https://dipp.marcruemekorf.nl**:

- the app: a Docker image on Google Cloud Run (europe-west4, Eemshaven NL)
- the database and auth: a Supabase project
- the price checks: Trigger.dev
- email: Resend

Only `main` is deployed. When CI passes on `main`, [`deploy.yml`](.github/workflows/deploy.yml) deploys the commit CI checked, in this order:

1. push the database migrations
2. deploy the Trigger.dev tasks
3. build the image and deploy it to Cloud Run

A failed step stops the rest, so the app never runs against an older schema. To deploy by hand, run the **Deploy** workflow from the Actions tab (`gh workflow run deploy.yml`).

Cloud Run keeps at most one instance (`--max-instances=1`). The Next.js cache lives in memory per instance, so one instance keeps it consistent and caps the cost. With `--min-instances=0`, the first request after an idle period takes a cold start of about 1–3 s.

### Variables

`NEXT_PUBLIC_*` values are inlined into the build (server code included), so changing one needs a new deploy. Runtime secrets are read when an instance starts.

You don't set these up front. Each setup step below tells you which values it gives you, and where to put them. This table lists them all in one place:

| Name                                   | Value (where to get it)                                                                                                             | Set in                                                                                                                                                  |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                 | `https://dipp.marcruemekorf.nl`                                                                                                     | GitHub variable ([GitHub](#5-github)), Trigger.dev ([Trigger.dev](#4-triggerdev))                                                                       |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase → the project's **Connect** dialog → Project URL (`https://<project-ref>.supabase.co`)                                     | GitHub variable ([GitHub](#5-github)), Trigger.dev ([Trigger.dev](#4-triggerdev))                                                                       |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Settings → API Keys, publishable key (`sb_publishable_…`)                                                                | GitHub variable ([GitHub](#5-github))                                                                                                                   |
| `SUPABASE_SECRET_KEY`                  | Supabase → Settings → API Keys, secret key (`sb_secret_…`)                                                                          | Secret Manager ([Google Cloud](#3-google-cloud), step 11), Trigger.dev ([Trigger.dev](#4-triggerdev))                                                   |
| `RESEND_API_KEY`                       | Resend → API Keys ([Resend](#1-resend))                                                                                             | Secret Manager ([Google Cloud](#3-google-cloud), step 11), Trigger.dev ([Trigger.dev](#4-triggerdev)), Supabase SMTP password ([Supabase](#2-supabase)) |
| `EMAIL_FROM`                           | `Dipp <alerts@dipp.marcruemekorf.nl>`                                                                                               | Secret Manager ([Google Cloud](#3-google-cloud), step 11), Trigger.dev ([Trigger.dev](#4-triggerdev))                                                   |
| `BROWSERLESS_TOKEN`                    | your browserless.io account (optional)                                                                                              | Secret Manager ([Google Cloud](#3-google-cloud), step 11), Trigger.dev ([Trigger.dev](#4-triggerdev))                                                   |
| `BROWSERLESS_ENABLED`                  | `true` when `BROWSERLESS_TOKEN` exists; otherwise leave it unset                                                                    | GitHub variable ([GitHub](#5-github))                                                                                                                   |
| `GCP_PROJECT_ID`                       | the project ID on the Google Cloud dashboard ([Google Cloud](#3-google-cloud), step 1)                                              | GitHub variable ([GitHub](#5-github))                                                                                                                   |
| `GCP_WORKLOAD_IDENTITY_PROVIDER`       | `projects/<project-number>/locations/global/workloadIdentityPools/github/providers/dipp` ([Google Cloud](#3-google-cloud), step 10) | GitHub variable ([GitHub](#5-github))                                                                                                                   |
| `GCP_SERVICE_ACCOUNT`                  | `dipp-deploy@<project-id>.iam.gserviceaccount.com` ([Google Cloud](#3-google-cloud), step 7)                                        | GitHub variable ([GitHub](#5-github))                                                                                                                   |
| `GCP_RUNTIME_SERVICE_ACCOUNT`          | `dipp-run@<project-id>.iam.gserviceaccount.com` ([Google Cloud](#3-google-cloud), step 7)                                           | GitHub variable ([GitHub](#5-github))                                                                                                                   |
| `SUPABASE_PROJECT_REF`                 | Supabase → Settings → General, project ID                                                                                           | GitHub variable ([GitHub](#5-github))                                                                                                                   |
| `SUPABASE_ACCESS_TOKEN`                | Supabase → Account → Access Tokens                                                                                                  | GitHub secret ([GitHub](#5-github))                                                                                                                     |
| `SUPABASE_DB_PASSWORD`                 | the database password you chose when creating the Supabase project                                                                  | GitHub secret ([GitHub](#5-github))                                                                                                                     |
| `TRIGGER_PROJECT_REF`                  | Trigger.dev → Project settings (`proj_…`)                                                                                           | GitHub variable ([GitHub](#5-github))                                                                                                                   |
| `TRIGGER_ACCESS_TOKEN`                 | Trigger.dev → Production environment → API keys → New API key, **Deploy only** access                                               | GitHub secret ([GitHub](#5-github))                                                                                                                     |

The Trigger.dev tasks run outside Cloud Run, so they need their own copy of the runtime values.

No secret is in the repo or the image. GitHub signs in to Google Cloud with Workload Identity Federation, so there is no service-account key file either.

### One-time setup

Follow the steps in order: later steps need values from earlier ones. The Google Cloud steps use the console; each links to Google's docs for details. These names are used throughout:

| What                        | Value                                                     |
| --------------------------- | --------------------------------------------------------- |
| Region                      | `europe-west4`                                            |
| Artifact Registry repo      | `dipp`                                                    |
| Cloud Run service           | `dipp` (the workflow creates it on the first deploy)      |
| Deploy service account      | `dipp-deploy`, used by GitHub Actions                     |
| Runtime service account     | `dipp-run`, which the app runs as                         |
| Workload identity pool / ID | `github` / provider `dipp`                                |
| GitHub repository ID        | `1479392558` (`gh api repos/MarcRuemekorf/dipp --jq .id`) |

#### 1. Resend

1. Add the domain `dipp.marcruemekorf.nl` (region `eu-west-1`).
2. Add the records Resend shows (DKIM, SPF and the `send` MX) in Cloudflare, all **DNS only**, then verify.
3. Create an API key with sending access, limited to that domain. It's `RESEND_API_KEY` in Secret Manager and Trigger.dev, and the SMTP password in Supabase. Two separate keys are fine too.

#### 2. Supabase

1. Create a project. Frankfurt (`eu-central-1`) is the closest region to Eemshaven. Note the database password: it becomes `SUPABASE_DB_PASSWORD`.
2. Link the repo and check what the first deploy will push:

   ```bash
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <project-ref>
   pnpm exec supabase db push --remote --dry-run   # without --remote it targets the local stack
   ```

3. **Auth → URL Configuration:** set the site URL to `https://dipp.marcruemekorf.nl` and add `https://dipp.marcruemekorf.nl/auth/callback` as a redirect URL.
4. **Auth → SMTP Settings:** enable custom SMTP, so magic links aren't capped at the built-in mailer's ~2/hour:
   - host `smtp.resend.com`, port `465`
   - user `resend`, password: the Resend API key (section 1)
   - sender `alerts@dipp.marcruemekorf.nl`, name `Dipp`

   Then raise the email limit under Auth → Rate Limits.

5. Copy the Project URL from the project's **Connect** dialog (it becomes `NEXT_PUBLIC_SUPABASE_URL`), and the keys from **Settings → API Keys**:
   - the publishable key becomes `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - the secret key becomes `SUPABASE_SECRET_KEY`, in Secret Manager and Trigger.dev
6. Create an access token under **Account → Access Tokens**. It becomes `SUPABASE_ACCESS_TOKEN`.

#### 3. Google Cloud

1. **[Create a project](https://docs.cloud.google.com/resource-manager/docs/creating-managing-projects#creating_a_project).** Go to Manage resources → Create project. Pick a name, select the billing account, and click Create. Note the **project ID** and **project number** from the dashboard.
2. **[Link billing](https://docs.cloud.google.com/billing/docs/how-to/modify-project#enable_billing_for_a_project)** if you didn't pick an account in step 1. Go to Billing → My projects, then the project's ⋮ menu → Change billing. Cloud Run's free tier (2M requests, 180k vCPU-seconds and 360k GiB-seconds a month) still needs a billing account.
3. **[Create a budget](https://docs.cloud.google.com/billing/docs/how-to/budgets)** (for example €5 a month). Go to Billing → Budgets & alerts → Create budget:
   - **Define:** choose **Alerts only** and give it a name
   - **Scope:** keep all services. An alerts-only budget covers the whole billing account, so you can't pick a project; if Dipp is the only project on it, that's the same thing.
   - **Amount:** "Specified amount"
   - **Actions:** keep the default thresholds of 50%, 90% and 100%, and "Email alerts to billing admins and users"

   An alerts-only budget only sends email. The other type, **Spend cap enforcement** ([docs](https://docs.cloud.google.com/billing/docs/how-to/budgets)), is per project and only offers Cloud Run (and Cloud Run Functions). When spend passes the amount, it pauses the service until you lift the cap by hand, which takes the site offline. `--max-instances=1` already limits what Cloud Run can cost, so the alert is enough.

4. **[Enable the APIs](https://docs.cloud.google.com/service-usage/docs/enable-disable#enabling).** In APIs & Services → Library, enable each of:
   - Cloud Run Admin API
   - Artifact Registry API
   - Secret Manager API
   - IAM Service Account Credentials API
5. **[Create the Artifact Registry repository](https://docs.cloud.google.com/artifact-registry/docs/repositories/create-repos#create-console).** Go to Artifact Registry → Repositories → Create repository:
   - name `dipp`, format Docker, mode Standard
   - location type Region, `europe-west4`

   Format and location can't be changed later.

6. **[Add cleanup policies](https://docs.cloud.google.com/artifact-registry/docs/repositories/cleanup-policy).** Every deploy adds an image of about 80 MB, and 0.5 GB of storage is free. On the repository, go to Edit repository → Cleanup policies and add two:
   - _Keep most recent versions_, keep count 5
   - a _Conditional delete_ policy for versions older than 7 days

   A keep policy only protects images; the delete policy is what removes them. Choose **Delete artifacts** rather than Dry run. Policies run about once a day.

7. **[Create two service accounts](https://docs.cloud.google.com/iam/docs/service-accounts-create#creating)** under IAM & Admin → Service accounts → Create service account. Click Done after the name, skipping the optional role steps; step 8 sets the roles.
   - `dipp-deploy`: what GitHub Actions acts as
   - `dipp-run`: what the app runs as

   Each gets an email like `dipp-deploy@<project-id>.iam.gserviceaccount.com`, shown in the Email column. Step 8 calls that the **principal**.

8. **Set the service accounts' roles.**

   **`dipp-deploy`**
   - **Cloud Run Admin:** IAM & Admin → IAM → [Grant access](https://docs.cloud.google.com/iam/docs/grant-role-console#grant_an_iam_role). New principals: the `dipp-deploy` email. Role: Cloud Run Admin → Save. Admin rather than Developer, because making the service public needs `run.services.setIamPolicy`.
   - **Artifact Registry Writer:** Artifact Registry → Repositories → `dipp` → Permissions → [Add principal](https://docs.cloud.google.com/artifact-registry/docs/access-control#grant-repo). New principals: the `dipp-deploy` email. Role: Artifact Registry Writer → Save. This lets it push images.
   - **Service Account User:** IAM & Admin → Service accounts → click **`dipp-run`** → Permissions tab → [Grant access](https://docs.cloud.google.com/iam/docs/manage-access-service-accounts#grant-single-role). New principals: the `dipp-deploy` email. Role: Service Account User → Save. You set this one on `dipp-run`'s page because it lets `dipp-deploy` deploy the app to run as `dipp-run`.

   **`dipp-run`**
   - **Secret Manager Secret Accessor:** IAM & Admin → IAM → [Grant access](https://docs.cloud.google.com/iam/docs/grant-role-console#grant_an_iam_role). New principals: the `dipp-run` email. Role: Secret Manager Secret Accessor → Save. This lets the app read its secrets.

9. **[Set up Workload Identity Federation](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines#create_the_workload_identity_pool_and_provider)** so GitHub can act as `dipp-deploy` without a key file. Go to IAM & Admin → Workload Identity Federation → Create pool:
   - **pool:** name `github`
   - **provider:** OpenID Connect (OIDC), provider ID `dipp`, issuer URL `https://token.actions.githubusercontent.com/`, default audience
   - **attribute mapping:** `google.subject` = `assertion.sub`, and `attribute.repository_id` = `assertion.repository_id`
   - **attribute condition:** `assertion.repository_id == '1479392558' && assertion.ref == 'refs/heads/main'`

   The condition admits only this repository's `main` branch. Google recommends the numeric ID over the repository name, because a deleted repository's name can be claimed by someone else.

10. **[Let the pool impersonate `dipp-deploy`](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines#access).** On the pool, click Grant access → "Grant access using service account impersonation". Choose `dipp-deploy`, and under "Only identities matching the filter" set `repository_id` = `1479392558`. The provider's resource name, shown on the provider page, is the `GCP_WORKLOAD_IDENTITY_PROVIDER` variable: `projects/<project-number>/locations/global/workloadIdentityPools/github/providers/dipp`.
11. **[Create the secrets](https://docs.cloud.google.com/secret-manager/docs/creating-and-accessing-secrets#create-a-secret)** with the values from Resend and Supabase (sections 1 and 2). In Security → Secret Manager → Create secret, add:
    - `SUPABASE_SECRET_KEY`
    - `RESEND_API_KEY`
    - `EMAIL_FROM`
    - optionally `BROWSERLESS_TOKEN`, together with the GitHub variable `BROWSERLESS_ENABLED=true`

    The names must match exactly. To change a value, use the secret's ⋮ menu → [Add new version](https://docs.cloud.google.com/secret-manager/docs/add-secret-version), then redeploy. The service reads `:latest` when an instance starts ([docs](https://docs.cloud.google.com/run/docs/configuring/services/secrets)).

#### 4. Trigger.dev

1. Create a project. Its ref (`proj_…`) becomes the `TRIGGER_PROJECT_REF` variable. Put it in `.env.local` too if you run `pnpm trigger:dev`.
2. Select the **Production** environment, open **API keys** → **New API key**, and choose **Deploy only** access. Trigger.dev shows the value once; it becomes `TRIGGER_ACCESS_TOKEN` ([docs](https://trigger.dev/docs/github-actions)). Unlike a personal access token, it doesn't expire or depend on your account.
3. In the **Production** environment's variables, add:
   - `NEXT_PUBLIC_SITE_URL` (`https://dipp.marcruemekorf.nl`, used in email links)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `RESEND_API_KEY`
   - `EMAIL_FROM`
   - optionally `BROWSERLESS_TOKEN`

#### 5. GitHub

Add the variables and secrets from the [table above](#variables). In the browser: the repository's Settings → Secrets and variables → Actions, on the **Variables** or **Secrets** tab. Or, from this repository's folder:

```bash
gh variable set NEXT_PUBLIC_SITE_URL --body "https://dipp.marcruemekorf.nl"
gh variable set NEXT_PUBLIC_SUPABASE_URL --body "https://<project-ref>.supabase.co"
gh variable set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY --body "sb_publishable_…"
gh variable set SUPABASE_PROJECT_REF --body "<project-ref>"
gh variable set TRIGGER_PROJECT_REF --body "proj_…"
gh variable set GCP_PROJECT_ID --body "<project-id>"
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --body "projects/<project-number>/locations/global/workloadIdentityPools/github/providers/dipp"
gh variable set GCP_SERVICE_ACCOUNT --body "dipp-deploy@<project-id>.iam.gserviceaccount.com"
gh variable set GCP_RUNTIME_SERVICE_ACCOUNT --body "dipp-run@<project-id>.iam.gserviceaccount.com"
# gh variable set BROWSERLESS_ENABLED --body true

gh secret set SUPABASE_ACCESS_TOKEN    # prompts for the value
gh secret set SUPABASE_DB_PASSWORD
gh secret set TRIGGER_ACCESS_TOKEN
```

#### 6. First deploy

Run `gh workflow run deploy.yml`, follow it with `gh run watch`, then set up the domain (section 7). Check on the live site:

- sign in with a magic link
- add an item from a real shop
- share a list and open it signed out
- an alert email arrives after a price check

#### 7. The domain

[Cloud Run domain mappings](https://docs.cloud.google.com/run/docs/mapping-custom-domains#run) are available in europe-west4. Google labels them Preview and not recommended for production, and recommends a load balancer instead, which costs money. For this app the mapping is enough. The service must exist, so do this **after the first deploy** (section 6). Until then the console has no `dipp` service to select.

1. Go to Cloud Run → Domain mappings → Add mapping. Select the service `dipp` and choose "Verify a new domain".
2. Enter `marcruemekorf.nl` as the base domain. Search Console opens and asks for a TXT record: add it in Cloudflare, verify, then click "Continue verification and close".
3. Map `dipp.marcruemekorf.nl`. The console shows the DNS records to add; you can find them later under the mapping's ⋮ menu → DNS records. Add them in Cloudflare with the proxy status set to **DNS only** (grey cloud).
4. Google issues the certificate, which usually takes about 15 minutes and at most 24 hours. Because the record is DNS-only, Cloudflare's "Always Use HTTPS" doesn't apply; Google's certificate handles HTTPS.

**Fallback** if domain mappings are ever unavailable: put [Firebase Hosting](https://firebase.google.com/docs/hosting/cloud-run) in front. Add the project in Firebase, use a `firebase.json` with `"rewrites": [{ "source": "**", "run": { "serviceId": "dipp", "region": "europe-west4" } }]`, deploy it with `firebase deploy --only hosting`, and connect the custom domain in Firebase Hosting with the records it shows (DNS only in Cloudflare too).

### Testing the image locally

The image builds and runs against the local Supabase stack. `--network host` lets the container reach it on `127.0.0.1` (Linux):

```bash
set -a; . ./.env.local; set +a
docker build -t dipp-web \
  --build-arg NEXT_PUBLIC_SUPABASE_URL --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
  --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:8080 .
docker run --rm --network host \
  -e SUPABASE_SECRET_KEY -e RESEND_API_KEY -e EMAIL_FROM -e BROWSERLESS_TOKEN dipp-web
# http://localhost:8080. Magic links land in Mailpit as usual.
```

## Notes

- `cn` comes from `@/lib/utils`, configured with the design tokens' font sizes. Components added later with `shadcn add` import `cn` from the `cn` package directly; change that import to `@/lib/utils`, otherwise `text-body` will swallow text colours.
- Layer 3 (affiliate feeds such as Awin or TradeTracker) is not built yet; it slots in before layer 1 in `lib/pricing/fetch-product.ts`.
