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

| Name                                   | Where                         | Used for                                                        |
| -------------------------------------- | ----------------------------- | --------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                 | GitHub variable (build time)  | `https://dipp.marcruemekorf.nl`: magic-link redirects           |
| `NEXT_PUBLIC_SUPABASE_URL`             | GitHub variable (build time)  | `https://<project-ref>.supabase.co`                             |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | GitHub variable (build time)  | Supabase publishable key (`sb_publishable_…`)                   |
| `SUPABASE_SECRET_KEY`                  | Secret Manager (runtime)      | Supabase secret key (`sb_secret_…`), server only                |
| `RESEND_API_KEY`                       | Secret Manager (runtime)      | sending alert emails                                            |
| `EMAIL_FROM`                           | Secret Manager (runtime)      | `Dipp <alerts@dipp.marcruemekorf.nl>`                           |
| `BROWSERLESS_TOKEN`                    | Secret Manager (runtime)      | optional layer 2 scraping; only with `BROWSERLESS_ENABLED`      |
| `BROWSERLESS_ENABLED`                  | GitHub variable (deploy only) | `true` to mount `BROWSERLESS_TOKEN`; leave unset otherwise      |
| `GCP_PROJECT_ID`                       | GitHub variable (deploy only) | Google Cloud project ID, part of the image path                 |
| `GCP_WORKLOAD_IDENTITY_PROVIDER`       | GitHub variable (deploy only) | `projects/<number>/locations/global/workloadIdentityPools/…`    |
| `GCP_SERVICE_ACCOUNT`                  | GitHub variable (deploy only) | `dipp-deploy@<project>.iam.gserviceaccount.com`                 |
| `GCP_RUNTIME_SERVICE_ACCOUNT`          | GitHub variable (deploy only) | `dipp-run@<project>.iam.gserviceaccount.com`, Cloud Run runs as |
| `SUPABASE_PROJECT_REF`                 | GitHub variable (deploy only) | the live project to push migrations to                          |
| `SUPABASE_ACCESS_TOKEN`                | GitHub secret (deploy only)   | Supabase CLI login                                              |
| `SUPABASE_DB_PASSWORD`                 | GitHub secret (deploy only)   | the live database's password, for `db push`                     |
| `TRIGGER_PROJECT_REF`                  | GitHub variable (deploy only) | Trigger.dev project (`proj_…`)                                  |
| `TRIGGER_ACCESS_TOKEN`                 | GitHub secret (deploy only)   | Trigger.dev personal access token (`tr_pat_…`)                  |

The Trigger.dev tasks have their own copy of the runtime values (see [Trigger.dev](#5-triggerdev)).

No secret is in the repo or the image. GitHub signs in to Google Cloud with Workload Identity Federation, so there is no service-account key file either.

### One-time setup

Follow the steps in order: later steps need values from earlier ones. The shell snippets reuse these variables:

```bash
PROJECT_ID=dipp-prod           # pick a globally unique ID
REGION=europe-west4
GITHUB_REPO=MarcRuemekorf/dipp
DOMAIN=dipp.marcruemekorf.nl
```

#### 1. Google Cloud

Create the project and link a billing account. Cloud Run's free tier (2M requests, 180k vCPU-seconds and 360k GiB-seconds a month) still needs one.

```bash
gcloud projects create "$PROJECT_ID"
gcloud config set project "$PROJECT_ID"
gcloud billing accounts list
BILLING_ACCOUNT=XXXXXX-XXXXXX-XXXXXX   # from the list above
gcloud billing projects link "$PROJECT_ID" --billing-account="$BILLING_ACCOUNT"
```

Set a **budget alert**. It emails the billing admins and does not stop anything. The amount must be in the billing account's currency. In the console this is Billing → Budgets & alerts. From the CLI:

```bash
gcloud services enable billingbudgets.googleapis.com
gcloud billing budgets create --billing-account="$BILLING_ACCOUNT" \
  --display-name="Dipp" --budget-amount=5EUR \
  --filter-projects="projects/$PROJECT_ID" \
  --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0
```

Enable the APIs, then create the Artifact Registry repository the images go to:

```bash
gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com iamcredentials.googleapis.com

gcloud artifacts repositories create dipp --repository-format=docker --location="$REGION"
```

Every deploy adds an image of about 80 MB, and the free storage is 0.5 GB. A cleanup policy keeps the five newest images:

```bash
cat > /tmp/dipp-cleanup.json <<'EOF'
[
  { "name": "keep-recent", "action": { "type": "Keep" }, "mostRecentVersions": { "keepCount": 5 } },
  { "name": "delete-old", "action": { "type": "Delete" }, "condition": { "olderThan": "7d" } }
]
EOF
gcloud artifacts repositories set-cleanup-policies dipp --location="$REGION" \
  --policy=/tmp/dipp-cleanup.json --no-dry-run
```

Create two **service accounts**:

- `dipp-deploy`: what GitHub Actions acts as. It deploys to Cloud Run, pushes images, and lets the service run as `dipp-run`.
- `dipp-run`: what the app runs as. It may only read secrets.

```bash
gcloud iam service-accounts create dipp-deploy --display-name="Dipp deploy (GitHub Actions)"
gcloud iam service-accounts create dipp-run --display-name="Dipp runtime (Cloud Run)"
DEPLOY_SA="dipp-deploy@$PROJECT_ID.iam.gserviceaccount.com"
RUN_SA="dipp-run@$PROJECT_ID.iam.gserviceaccount.com"

# run.admin rather than run.developer: --allow-unauthenticated sets the service's IAM policy.
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$DEPLOY_SA" --role=roles/run.admin
gcloud artifacts repositories add-iam-policy-binding dipp --location="$REGION" \
  --member="serviceAccount:$DEPLOY_SA" --role=roles/artifactregistry.writer
gcloud iam service-accounts add-iam-policy-binding "$RUN_SA" \
  --member="serviceAccount:$DEPLOY_SA" --role=roles/iam.serviceAccountUser

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$RUN_SA" --role=roles/secretmanager.secretAccessor
```

Set up **Workload Identity Federation**. GitHub's OIDC token is exchanged for a short-lived token of `dipp-deploy`. The provider only accepts tokens from this repository's `main` branch:

```bash
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')

gcloud iam workload-identity-pools create github --location=global --display-name="GitHub"
gcloud iam workload-identity-pools providers create-oidc dipp \
  --location=global --workload-identity-pool=github --display-name="Dipp repository" \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
  --attribute-condition="assertion.repository == '$GITHUB_REPO' && assertion.ref == 'refs/heads/main'"

gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/$GITHUB_REPO"

# The value for the GCP_WORKLOAD_IDENTITY_PROVIDER variable:
echo "projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/dipp"
```

Add the **Secret Manager** entries once you have the values from Supabase and Resend (steps 3 and 4). `read -rs` keeps the value out of your shell history, and `printf` adds no trailing newline:

```bash
for name in SUPABASE_SECRET_KEY RESEND_API_KEY EMAIL_FROM; do
  read -rsp "$name: " value && echo
  printf '%s' "$value" | gcloud secrets create "$name" --data-file=-
done
# Optional, with the GitHub variable BROWSERLESS_ENABLED=true:
read -rsp "BROWSERLESS_TOKEN: " value && echo
printf '%s' "$value" | gcloud secrets create BROWSERLESS_TOKEN --data-file=-
```

To change a value later, run `gcloud secrets versions add <name> --data-file=-` and redeploy. The service reads `:latest` when an instance starts.

#### 2. The domain

Cloud Run domain mappings are available in europe-west4 (in Preview). They need the service to exist, so do this **after the first deploy**.

Verify that you own the base domain. This opens Search Console, which asks for a TXT record. Add it in Cloudflare.

```bash
gcloud domains verify marcruemekorf.nl
gcloud domains list-user-verified
```

Map the domain and print the DNS record it needs:

```bash
gcloud beta run domain-mappings create --service=dipp --domain="$DOMAIN" --region="$REGION"
gcloud beta run domain-mappings describe --domain="$DOMAIN" --region="$REGION" \
  --format='value(status.resourceRecords)'
```

In Cloudflare, add `CNAME dipp → ghs.googlehosted.com` with the proxy status set to **DNS only** (grey cloud). Google issues the certificate, which can take up to an hour. Because the record is DNS-only, Cloudflare's "Always Use HTTPS" doesn't apply here. Google's certificate handles HTTPS.

**Fallback** if domain mappings are ever unavailable: put Firebase Hosting in front. Add the project in Firebase, then use a `firebase.json` with `"rewrites": [{ "source": "**", "run": { "serviceId": "dipp", "region": "europe-west4" } }]`, deploy it with `firebase deploy --only hosting`, and connect the custom domain in Firebase Hosting with the records it shows (DNS only in Cloudflare too).

#### 3. Supabase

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
   - user `resend`, password: a Resend API key (step 4)
   - sender `alerts@dipp.marcruemekorf.nl`, name `Dipp`

   Then raise the email limit under Auth → Rate Limits.

5. Copy the keys from **Project Settings → API Keys**:
   - the publishable key becomes `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - the secret key becomes `SUPABASE_SECRET_KEY`, in Secret Manager and Trigger.dev
6. Create an access token under **Account → Access Tokens**. It becomes `SUPABASE_ACCESS_TOKEN`.

#### 4. Resend

1. Add the domain `dipp.marcruemekorf.nl` (region `eu-west-1`).
2. Add the records Resend shows (DKIM, SPF and the `send` MX) in Cloudflare, all **DNS only**, then verify.
3. Create an API key with sending access, limited to that domain. It's `RESEND_API_KEY` in Secret Manager and Trigger.dev, and the SMTP password in Supabase. Two separate keys are fine too.

#### 5. Trigger.dev

1. Create a project. Its ref (`proj_…`) becomes the `TRIGGER_PROJECT_REF` variable. Put it in `.env.local` too if you run `pnpm trigger:dev`.
2. Create a personal access token under **Account → Tokens**. It becomes `TRIGGER_ACCESS_TOKEN`.
3. In the **Production** environment's variables, add:
   - `NEXT_PUBLIC_SITE_URL` (`https://dipp.marcruemekorf.nl`, used in email links)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `RESEND_API_KEY`
   - `EMAIL_FROM`
   - optionally `BROWSERLESS_TOKEN`

#### 6. GitHub

Add the variables and secrets from the [table above](#variables):

```bash
gh variable set NEXT_PUBLIC_SITE_URL --body "https://dipp.marcruemekorf.nl"
gh variable set NEXT_PUBLIC_SUPABASE_URL --body "https://<project-ref>.supabase.co"
gh variable set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY --body "sb_publishable_…"
gh variable set SUPABASE_PROJECT_REF --body "<project-ref>"
gh variable set TRIGGER_PROJECT_REF --body "proj_…"
gh variable set GCP_PROJECT_ID --body "$PROJECT_ID"
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --body "projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/dipp"
gh variable set GCP_SERVICE_ACCOUNT --body "$DEPLOY_SA"
gh variable set GCP_RUNTIME_SERVICE_ACCOUNT --body "$RUN_SA"
# gh variable set BROWSERLESS_ENABLED --body true

gh secret set SUPABASE_ACCESS_TOKEN    # prompts for the value
gh secret set SUPABASE_DB_PASSWORD
gh secret set TRIGGER_ACCESS_TOKEN
```

#### 7. First deploy

Run `gh workflow run deploy.yml`, follow it with `gh run watch`, then do the domain step (2). Check on the live site:

- sign in with a magic link
- add an item from a real shop
- share a list and open it signed out
- an alert email arrives after a price check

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
