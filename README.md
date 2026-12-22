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

You don't set these up front: the [setup steps](#one-time-setup) tell you when each value appears and where it goes. The numbers are the step numbers.

| Name                                   | Comes from (step)                                       | Set in (step)                                                          |
| -------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                 | `https://dipp.marcruemekorf.nl`                         | GitHub variable (5.1), Trigger.dev (4.3)                               |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase (2.3)                                          | GitHub variable (5.1), Trigger.dev (4.3)                               |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase (2.3)                                          | GitHub variable (5.1)                                                  |
| `SUPABASE_SECRET_KEY`                  | Supabase (2.3)                                          | Secret Manager (3.11), Trigger.dev (4.3)                               |
| `RESEND_API_KEY`                       | Resend (1.4)                                            | Secret Manager (3.11), Trigger.dev (4.3), Supabase SMTP password (2.6) |
| `EMAIL_FROM`                           | `Dipp <alerts@dipp.marcruemekorf.nl>`                   | Secret Manager (3.11), Trigger.dev (4.3)                               |
| `BROWSERLESS_TOKEN`                    | your browserless.io account (optional)                  | Secret Manager (3.11), Trigger.dev (4.3)                               |
| `BROWSERLESS_ENABLED`                  | `true` when `BROWSERLESS_TOKEN` exists; otherwise unset | GitHub variable (5.1)                                                  |
| `GCP_PROJECT_ID`                       | Google Cloud (3.1)                                      | GitHub variable (5.1)                                                  |
| `GCP_WORKLOAD_IDENTITY_PROVIDER`       | Google Cloud (3.10)                                     | GitHub variable (5.1)                                                  |
| `GCP_SERVICE_ACCOUNT`                  | Google Cloud (3.7)                                      | GitHub variable (5.1)                                                  |
| `GCP_RUNTIME_SERVICE_ACCOUNT`          | Google Cloud (3.7)                                      | GitHub variable (5.1)                                                  |
| `SUPABASE_PROJECT_REF`                 | Supabase (2.2)                                          | GitHub variable (5.1)                                                  |
| `SUPABASE_ACCESS_TOKEN`                | Supabase (2.4)                                          | GitHub secret (5.2)                                                    |
| `SUPABASE_DB_PASSWORD`                 | Supabase (2.1)                                          | GitHub secret (5.2)                                                    |
| `TRIGGER_PROJECT_REF`                  | Trigger.dev (4.1)                                       | GitHub variable (5.1)                                                  |
| `TRIGGER_ACCESS_TOKEN`                 | Trigger.dev (4.2)                                       | GitHub secret (5.2)                                                    |

The Trigger.dev tasks run outside Cloud Run, so they need their own copy of the runtime values.

No secret is in the repo or the image. GitHub signs in to Google Cloud with Workload Identity Federation, so there is no service-account key file either.

### One-time setup

Set up the services in the order below: each one needs values from the ones before it. Every step has the same parts:

- **Go to:** where to click
- **Fill in:** what to enter
- **You get:** a value to save, and where it's used later
- **Why:** what the step is for

**Before you start**

- Have an account at [Resend](https://resend.com), [Supabase](https://supabase.com), [Google Cloud](https://console.cloud.google.com) and [Trigger.dev](https://cloud.trigger.dev), and access to the Cloudflare DNS of `marcruemekorf.nl`.
- Open a note in your password manager. Several keys are shown only once, and later steps ask for them. The [Variables](#variables) table lists every value.

These names are used throughout:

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

Resend sends all of Dipp's email: the sign-in links (through Supabase) and the price alerts (from Trigger.dev).

**1.1 Add the domain**

- **Go to:** Domains → **Add Domain**
- **Fill in:** name `dipp.marcruemekorf.nl`, region **Ireland (eu-west-1)**. Leave the other options as they are.
- **You get:** a **Records** tab with the DNS records Resend needs: a DKIM record (`resend._domainkey`) and the SPF records on `send`.
- **Why:** mail servers only trust email from a domain that proves it allows the sender. These records are that proof.

**1.2 Add the DNS records in Cloudflare**

- **Go to:** Cloudflare → `marcruemekorf.nl` → DNS → Records → **Add record**, once per record on Resend's Records tab
- **Fill in:** copy the **Type**, **Name** and value exactly as Resend shows them. Leave off the domain in the name: `send.dipp`, not `send.dipp.marcruemekorf.nl`. For an MX record, the value goes in **Mail server**, with the **Priority** Resend shows (usually `10`). If a CNAME record has a **Proxy status** switch, set it to **DNS only** (grey cloud). TXT and MX records have no switch.
- Resend can also add the records for you: its **Sign in to Cloudflare** button does the same thing.
- **Why:** this publishes the proof from step 1.1.

**1.3 Verify the domain**

- **Go to:** Resend → Domains → `dipp.marcruemekorf.nl` → **Verify DNS Records**
- **You get:** the status changes to Verified, usually within 15 minutes ([troubleshooting](https://resend.com/docs/knowledge-base/what-if-my-domain-is-not-verifying)).
- **Why:** Resend refuses to send from a domain until it's verified.

**1.4 Create an API key**

- **Go to:** API Keys → **Create API Key**
- **Fill in:** name `dipp-production`, permission **Sending access**, domain `dipp.marcruemekorf.nl`
- **You get:** the key (`re_…`), shown once. It's `RESEND_API_KEY`, used in steps 2.6 (Supabase SMTP), 3.11 (Secret Manager) and 4.3 (Trigger.dev).
- **Why:** Sending access to one domain is the least the app needs. A leaked key can't read your other email or send from other domains.

#### 2. Supabase

Supabase holds the database and handles sign-in.

**2.1 Create the project**

- **Go to:** the Supabase dashboard → **New project**
- **Fill in:**
  - **Project name:** `dipp`
  - **Database password:** click Generate, and save it
  - **Region:** **Central EU (Frankfurt)**, the closest to Google's Eemshaven
  - If the security options show **Enable Data API**, keep it on: the app talks to the database through it. If they show **Grant API access to new tables automatically**, keep that on too: the migrations rely on it. Enable RLS automatically can stay off; every migration turns it on itself.
- **You get:** the database password. It's `SUPABASE_DB_PASSWORD` (step 5.2).
- **Why:** this is the production database. The workflow pushes the migrations into it on every deploy.

**2.2 Note the project ID**

- **Go to:** Project Settings → **General**
- **You get:** **Project ID**, a string like `abcdefghijklmnopqrst`. It's `SUPABASE_PROJECT_REF` (step 5.1). It's also in the project's URL.
- **Why:** the workflow uses it to find the project.

**2.3 Copy the URL and keys**

- **Go to:** the **Connect** button at the top of the project for the **Project URL**, then Project Settings → **API Keys** for the keys. If the page has no keys yet, click **Create new API keys**.
- **You get:**
  - Project URL (`https://<project-id>.supabase.co`): `NEXT_PUBLIC_SUPABASE_URL` (steps 4.3, 5.1)
  - publishable key (`sb_publishable_…`): `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (step 5.1)
  - secret key (`sb_secret_…`, click reveal to copy it): `SUPABASE_SECRET_KEY` (steps 3.11, 4.3)
- **Why:** the publishable key is safe in the browser and only reaches what RLS allows. The secret key bypasses RLS: the price checks use it, and it must stay secret.

**2.4 Create an access token**

- **Go to:** your avatar → **Account** → **Access Tokens** ([direct link](https://supabase.com/dashboard/account/tokens)) → generate a new token
- **Fill in:** name `dipp-github`. If it asks for a scope, limit it to the `dipp` project, with read access to Project settings, API keys and API key secrets ([docs](https://supabase.com/docs/guides/platform/personal-access-tokens)).
- **You get:** the token (`sbp_…`), shown once. It's `SUPABASE_ACCESS_TOKEN` (step 5.2).
- **Why:** the workflow logs in to Supabase with it to push the migrations.

**2.5 Set the URLs for sign-in**

- **Go to:** Authentication → **URL Configuration**
- **Fill in:**
  - **Site URL:** `https://dipp.marcruemekorf.nl` → Save changes
  - **Redirect URLs** → **Add URL:** `https://dipp.marcruemekorf.nl/auth/callback` → Save URLs
- **Why:** after someone clicks the magic link, Supabase only sends them to an address on this list. That stops anyone from crafting a link that delivers a login to their own site. With a wrong or missing entry, Supabase silently uses the Site URL instead, and sign-in fails.

**2.6 Send the sign-in email through Resend**

- **Go to:** Authentication → **Emails** → **SMTP Settings** tab → turn on **Enable custom SMTP**
- **Fill in:**
  - **Sender email address:** `alerts@dipp.marcruemekorf.nl`
  - **Sender name:** `Dipp`
  - **Host:** `smtp.resend.com`
  - **Port number:** `465`
  - **Username:** `resend` (literally that word)
  - **Password:** the Resend API key (step 1.4)
  - → Save changes
- **Why:** Supabase's built-in mailer sends 2 emails an hour, and only to members of your Supabase team ([docs](https://supabase.com/docs/guides/auth/auth-smtp)). Other people would never get a sign-in link.

**2.7 Check the email limit**

- **Go to:** Authentication → **Rate Limits**
- **Fill in:** **Rate limit for sending emails** goes up to 30 an hour when you turn on custom SMTP. That's plenty; Resend's free plan allows 100 emails a day.
- **Why:** this is Supabase's own cap, separate from Resend's.

**2.8 Check what the first deploy will push**

In this repository's folder:

```bash
pnpm exec supabase login                          # opens the browser
pnpm exec supabase link --project-ref <project-id>
pnpm exec supabase db push --remote --dry-run     # lists the migrations; changes nothing
```

`--remote` matters: without it, `db push` targets your local Supabase stack.

#### 3. Google Cloud

Google Cloud runs the app. These steps use the [console](https://console.cloud.google.com); each links to Google's docs for details.

**3.1 [Create a project](https://docs.cloud.google.com/resource-manager/docs/creating-managing-projects#creating_a_project)**

- **Go to:** IAM & Admin → Manage resources → **Create project**
- **Fill in:** a name (for example `dipp`) and your billing account → Create
- **You get:** the **project ID** and **project number**, both on the project's dashboard. The ID is `GCP_PROJECT_ID` (step 5.1); the number goes into `GCP_WORKLOAD_IDENTITY_PROVIDER` (step 3.10).

**3.2 [Link billing](https://docs.cloud.google.com/billing/docs/how-to/modify-project#enable_billing_for_a_project)** (skip if you picked a billing account in 3.1)

- **Go to:** Billing → My projects → the project's ⋮ menu → **Change billing**
- **Why:** Cloud Run's free tier (2M requests, 180k vCPU-seconds and 360k GiB-seconds a month) still needs a billing account.

**3.3 [Create a budget](https://docs.cloud.google.com/billing/docs/how-to/budgets)**

- **Go to:** Billing → Budgets & alerts → **Create budget**
- **Fill in:**
  - **Define:** **Alerts only**, name `dipp`
  - **Scope:** keep all services. An alerts-only budget covers the whole billing account, so there's no project to pick.
  - **Amount:** Specified amount, for example €5
  - **Actions:** keep the 50%, 90% and 100% thresholds and "Email alerts to billing admins and users"
- **Why:** you get an email before costs become real. The other type, **Spend cap enforcement**, pauses Cloud Run when the cap is hit, which takes the site offline. `--max-instances=1` already limits what Cloud Run can cost, so an alert is enough.

**3.4 [Enable the APIs](https://docs.cloud.google.com/service-usage/docs/enable-disable#enabling)**

- **Go to:** APIs & Services → Library. Search for each of these and click **Enable**:
  - Cloud Run Admin API
  - Artifact Registry API
  - Secret Manager API
  - IAM Service Account Credentials API
- **Why:** a new project has most services switched off. These are the ones the deploy uses.

**3.5 [Create the image repository](https://docs.cloud.google.com/artifact-registry/docs/repositories/create-repos#create-console)**

- **Go to:** Artifact Registry → Repositories → **Create repository**
- **Fill in:** name `dipp`, format **Docker**, mode **Standard**, location type **Region**, `europe-west4` → Create. Format and location can't be changed later.
- **Why:** every deploy builds a Docker image and stores it here; Cloud Run starts the app from it.

**3.6 [Add cleanup policies](https://docs.cloud.google.com/artifact-registry/docs/repositories/cleanup-policy)**

- **Go to:** Artifact Registry → `dipp` → **Edit repository** → Cleanup policies
- **Fill in:** two policies, then choose **Delete artifacts** (not Dry run) → Update:
  - **Keep most recent versions**, keep count `5`
  - **Conditional delete**, for versions older than `7d`
- **Why:** each image is about 80 MB and 0.5 GB of storage is free. The keep policy protects the latest 5; the delete policy removes the rest. Policies run about once a day.

**3.7 [Create two service accounts](https://docs.cloud.google.com/iam/docs/service-accounts-create#creating)**

- **Go to:** IAM & Admin → Service accounts → **Create service account**, twice
- **Fill in:** name `dipp-deploy`, then `dipp-run`. Click **Done** after the name; skip the optional role steps, 3.8 sets them.
- **You get:** an email per account, in the Email column, like `dipp-deploy@<project-id>.iam.gserviceaccount.com`. They're `GCP_SERVICE_ACCOUNT` and `GCP_RUNTIME_SERVICE_ACCOUNT` (step 5.1). In 3.8 the console calls these emails **principals**.
- **Why:** a service account is an identity for a program instead of a person. GitHub Actions deploys as `dipp-deploy`, and the app runs as `dipp-run`. Each only gets the access it needs.

**3.8 Give the service accounts their roles**

A role is a set of permissions. Each line below says where to add the role; in the dialog, put the account's email in **New principals**, pick the role, and click **Save**.

`dipp-deploy`:

- **Cloud Run Admin:** IAM & Admin → IAM → [Grant access](https://docs.cloud.google.com/iam/docs/grant-role-console#grant_an_iam_role). Lets it deploy the app. Admin, not Developer, because making the site public needs `run.services.setIamPolicy`.
- **Artifact Registry Writer:** Artifact Registry → Repositories → `dipp` → Permissions → [Add principal](https://docs.cloud.google.com/artifact-registry/docs/access-control#grant-repo). Lets it push images.
- **Service Account User:** IAM & Admin → Service accounts → click **`dipp-run`** → Permissions tab → [Grant access](https://docs.cloud.google.com/iam/docs/manage-access-service-accounts#grant-single-role). The principal is still the `dipp-deploy` email. Lets `dipp-deploy` deploy an app that runs as `dipp-run`; that's why you set it on `dipp-run`'s page.

`dipp-run`:

- **Secret Manager Secret Accessor:** IAM & Admin → IAM → [Grant access](https://docs.cloud.google.com/iam/docs/grant-role-console#grant_an_iam_role). Lets the app read its secrets (step 3.11).

**3.9 [Let GitHub sign in without a key](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines#create_the_workload_identity_pool_and_provider)**

- **Go to:** IAM & Admin → Workload Identity Federation → **Create pool**
- **Fill in:**
  - **Pool:** name `github`
  - **Provider:** OpenID Connect (OIDC), provider ID `dipp`, issuer URL `https://token.actions.githubusercontent.com/`, default audience
  - **Attribute mapping:** `google.subject` = `assertion.sub`, and `attribute.repository_id` = `assertion.repository_id`
  - **Attribute condition:** `assertion.repository_id == '1479392558' && assertion.ref == 'refs/heads/main'`
- **Why:** every GitHub Actions run gets a signed token that says which repository and branch it comes from. Google checks that token instead of a stored key file, which could leak. The condition admits only this repository's `main` branch. It uses the numeric ID, because a deleted repository's name can be claimed by someone else.

**3.10 [Let the pool act as `dipp-deploy`](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines#access)**

- **Go to:** the `github` pool → **Grant access** → **Grant access using service account impersonation**
- **Fill in:** service account `dipp-deploy`; under "Only identities matching the filter", `repository_id` = `1479392558` → Save
- **You get:** the provider's resource name, on the `dipp` provider's page: `projects/<project-number>/locations/global/workloadIdentityPools/github/providers/dipp`. It's `GCP_WORKLOAD_IDENTITY_PROVIDER` (step 5.1).
- **Why:** 3.9 lets GitHub sign in; this step says what it may do once signed in: act as `dipp-deploy`.

**3.11 [Store the app's secrets](https://docs.cloud.google.com/secret-manager/docs/creating-and-accessing-secrets#create-a-secret)**

- **Go to:** Security → Secret Manager → **Create secret**, once per secret
- **Fill in:** the name exactly as below, and the value with no quotes or trailing newline. Leave the other options as they are.
  - `SUPABASE_SECRET_KEY`: the secret key (step 2.3)
  - `RESEND_API_KEY`: the Resend key (step 1.4)
  - `EMAIL_FROM`: `Dipp <alerts@dipp.marcruemekorf.nl>`
  - optionally `BROWSERLESS_TOKEN`, with the GitHub variable `BROWSERLESS_ENABLED=true` (step 5.1)
- **Why:** the deploy tells Cloud Run to read each secret into an environment variable of the same name, so a typo makes the deploy fail. Cloud Run reads them as `dipp-run` when an instance starts ([docs](https://docs.cloud.google.com/run/docs/configuring/services/secrets)). To change a value later: the secret's ⋮ menu → [Add new version](https://docs.cloud.google.com/secret-manager/docs/add-secret-version), then redeploy.

#### 4. Trigger.dev

Trigger.dev runs the price checks and sends the alert emails, on its own servers.

**4.1 Create the project**

- **Go to:** the Trigger.dev dashboard → new project, name `dipp`
- **You get:** the project ref (`proj_…`) on the **Project settings** page. It's `TRIGGER_PROJECT_REF` (step 5.1). Put it in `.env.local` too if you run `pnpm trigger:dev`.

**4.2 Create a deploy key**

- **Go to:** select the **Production** environment → **API keys** → **New API key**
- **Fill in:** name `github`, access **Deploy only**
- **You get:** the key (`tr_prod_…`), shown once. It's `TRIGGER_ACCESS_TOKEN` (step 5.2).
- **Why:** GitHub uploads the tasks with it. It can only deploy, and unlike a personal access token it doesn't expire or depend on your account ([docs](https://trigger.dev/docs/github-actions)).

**4.3 Add the environment variables**

- **Go to:** **Environment Variables** → **Add new**, and tick only **Production**
- **Fill in:** one row per variable (**Add another** adds a row):
  - `NEXT_PUBLIC_SITE_URL`: `https://dipp.marcruemekorf.nl`, used in email links
  - `NEXT_PUBLIC_SUPABASE_URL`: the Project URL (step 2.3)
  - `SUPABASE_SECRET_KEY`: the secret key (step 2.3)
  - `RESEND_API_KEY`: the Resend key (step 1.4)
  - `EMAIL_FROM`: `Dipp <alerts@dipp.marcruemekorf.nl>`
  - optionally `BROWSERLESS_TOKEN`
- **Why:** the tasks run on Trigger.dev, not on Cloud Run, so they can't read Google's secrets and need their own copy.

#### 5. GitHub

The deploy workflow reads these from the repository's settings. Variables stay readable; secrets are hidden once saved.

**5.1 Add the variables**

- **Go to:** the repository's Settings → Secrets and variables → Actions → **Variables** tab → New repository variable. Or run the commands below from this repository's folder.
- **Fill in:** replace each `<…>` with your value:

```bash
gh variable set NEXT_PUBLIC_SITE_URL --body "https://dipp.marcruemekorf.nl"
gh variable set NEXT_PUBLIC_SUPABASE_URL --body "https://<project-id>.supabase.co"              # 2.3
gh variable set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY --body "sb_publishable_…"                 # 2.3
gh variable set SUPABASE_PROJECT_REF --body "<supabase-project-id>"                             # 2.2
gh variable set TRIGGER_PROJECT_REF --body "proj_…"                                             # 4.1
gh variable set GCP_PROJECT_ID --body "<gcp-project-id>"                                        # 3.1
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --body "projects/<project-number>/locations/global/workloadIdentityPools/github/providers/dipp"  # 3.10
gh variable set GCP_SERVICE_ACCOUNT --body "dipp-deploy@<gcp-project-id>.iam.gserviceaccount.com"     # 3.7
gh variable set GCP_RUNTIME_SERVICE_ACCOUNT --body "dipp-run@<gcp-project-id>.iam.gserviceaccount.com" # 3.7
# gh variable set BROWSERLESS_ENABLED --body true   # only with a BROWSERLESS_TOKEN secret (3.11)
```

**5.2 Add the secrets**

- **Go to:** the same page → **Secrets** tab → New repository secret. Or run these; each one prompts for the value, so it doesn't end up in your shell history:

```bash
gh secret set SUPABASE_ACCESS_TOKEN   # 2.4
gh secret set SUPABASE_DB_PASSWORD    # 2.1
gh secret set TRIGGER_ACCESS_TOKEN    # 4.2
```

#### 6. First deploy

**6.1 Run the workflow**

- **Run:** `gh workflow run deploy.yml`, then `gh run watch` to follow it. Or: the Actions tab → **Deploy** → Run workflow.
- **You get:** the migrations in Supabase, the tasks on Trigger.dev, and the Cloud Run service `dipp` with a `…run.app` URL (Cloud Run → `dipp`). Open that URL to see the app run.
- **Why:** from now on this happens on every push to `main` that passes CI. The first run creates the service, which step 7 needs.

Signing in on the `run.app` URL won't work: the magic link leads to `dipp.marcruemekorf.nl`, which comes in step 7.

#### 7. The domain

[Cloud Run domain mappings](https://docs.cloud.google.com/run/docs/mapping-custom-domains#run) are available in europe-west4. Google labels them Preview and recommends a load balancer for production instead, which costs money. For this app the mapping is enough.

**7.1 Add the mapping**

- **Go to:** Cloud Run → Domain mappings → **Add mapping**
- **Fill in:** the service `dipp` (it exists after step 6), then **Verify a new domain** with base domain `marcruemekorf.nl`
- **Why:** Google only maps a domain you've proven you own.

**7.2 Verify the domain**

- **Go to:** the Search Console page that opens. It asks for a TXT record.
- **Fill in:** add the TXT record in Cloudflare (DNS → Records → Add record, name `@`), click Verify, then back in Cloud Run click **Continue verification and close**.

**7.3 Point the subdomain at Cloud Run**

- **Fill in:** map `dipp.marcruemekorf.nl`. The console shows the DNS records to add (later: the mapping's ⋮ menu → DNS records). Add them in Cloudflare with proxy status **DNS only** (grey cloud).
- **Why:** with the proxy on, Cloudflare would answer instead of Google, and Google couldn't issue the certificate.

**7.4 Wait for the certificate, then test**

Google issues the HTTPS certificate, usually in about 15 minutes and at most in 24 hours. Then check on `https://dipp.marcruemekorf.nl`:

- sign in with a magic link
- add an item from a real shop
- share a list and open it signed out
- an alert email arrives after a price check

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
