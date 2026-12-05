# Code Biruni News Portal

A single Next.js App Router application for the Code Biruni newsroom. The UI and
server-side application code live in this repository; there is no separate API
server or admin application.

## Requirements

- Node.js 20.9 or later
- npm
- MongoDB (needed when database-backed features are used)

## Local setup

1. Install dependencies with `npm install`.
2. Add the credentials for the services you intend to use to the root `.env`
   file.
3. Start the development server with `npm run dev`.
4. Open [http://localhost:3000](http://localhost:3000).

The Phase 1 foundation page works without third-party credentials. Database,
authentication, and media integrations validate their configuration when used.

## Environment variables

| Variables | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public canonical application URL (defaults to localhost). |
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_SHORT_NAME`, `NEXT_PUBLIC_APP_LOGO` | Optional public branding values. |
| `MONGODB_URI` | MongoDB connection string. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-side Cloudinary access; configure all three together. |
| `NEWSDATA_API_KEY` | Server-only NewsData.io API access; never expose it to browser code. |
| `NEWSDATA_DAILY_LIMIT` | Optional NewsData.io daily request ceiling (default 200; never exceeds 200). |
| `NEWSDATA_MIN_FETCH_INTERVAL` | Minimum seconds between manual/cron sync attempts (default 300); homepage visits refresh immediately, subject to quota and sync locking. |
| `EXTERNAL_NEWS_MAX_STORAGE` | Maximum unique external-news cache records in MongoDB (default 2000). |
| `EXTERNAL_NEWS_TIMEZONE` | Quota reset timezone (default `Asia/Dhaka`). |
| `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID` | Optional YouTube Data API integration. |
| `GOLD_PRICE_API_KEY`, `STOCK_MARKET_API_KEY`, `MARKET_API_KEY`, `MARKET_API_BASE_URL` | Legacy placeholders; not used by the current manual gold/FX/DSE/CSE modules. No public-feed provider is enabled without suitable redistribution rights. |
| `CRON_SECRET` | Secret used to authorize scheduled-job requests. |
| `ADVERTISEMENT_TRACKING_SECRET` | At least 32 random characters; signs ad impression/click tokens and hashes daily visitor keys. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional Upstash REST cache; configure together. |

Next.js loads root `.env*` files automatically. Never commit `.env`, `.env.local`,
or any other secret-bearing environment file. Only `NEXT_PUBLIC_` variables are
intended for browser access; all service credentials remain server-side.

## Accounts and saved news

Authentication uses the MongoDB `User` and `AuthSession` models; Clerk is not
used. Roles are `admin` and `user`. Create the first administrator locally with
`npm run create-admin`; enter the email, display name, and password when prompted.
You can pass the email directly with `npm run create-admin -- admin@example.com`.
Public signups always receive the `user` role. Admins
can promote or demote users from `/admin`.
Existing MongoDB user records can be migrated locally by setting their initial
password with `npm run db:set-user-password -- user@example.com`.

Passwords are stored as scrypt hashes. Session tokens are random, HttpOnly,
SameSite cookies whose hashes are stored in MongoDB and expire after 30 days.
The session token itself is never stored in the database. Article saves use
IndexedDB in the current browser and are visible at `/profile`; they do not
synchronize between browsers or devices. No email delivery provider is
configured, so password reset and email verification are not available.

## Database layer

The server-only Mongoose models include the newsroom, user/account session, category,
advertising, settings, contact, video, provider cache, market, submission,
subscriber, bookmark, notification, navigation, activity, and push-subscription
collections. External-news cache articles and synchronization metadata are stored
in MongoDB alongside the rest of the application data. News and nested
categories have stable references and indexes.
Provider-imported news is tagged separately and deduplicated by provider name
and external article ID. External provider articles are stored separately and
deduplicated by provider article ID and a normalized original-URL hash. Only
external articles have an expiry index; published newsroom articles are never
removed by external cache expiration.

## External news

The external news engine runs inside this Next.js application. NewsData.io
requests use `NEWSDATA_API_KEY`, Bengali (`bn`), and Bangladesh (`bd`). External
articles, quotas, provider cursors, synchronization metadata, locks, and backoff
state are stored in MongoDB through Mongoose. MongoDB is the only database used
by the application at runtime.

The MongoDB cache holds at most 2,000 unique articles by default, deduplicates
by `article_id`, and deletes the oldest excess records after each successful
insert. The 200-request default is converted to an effective 190-request limit
to keep a safety margin. Quota counters reset in the configured timezone
(default `Asia/Dhaka`). Synchronization uses a process lock and an atomic,
expiring MongoDB lock so concurrent Vercel function instances cannot start the
same provider sync at once.

Public endpoints and pages read MongoDB only and never call NewsData.io. Provider
calls occur only through the protected admin sync action or cron route. Infinite
scroll and combined search/category/source/date filters are served through
`/api/public/external-news`.

### Migrating the old local SQLite cache

The application no longer reads or writes SQLite. To preserve the existing local
cache, stop local app processes and back up `data/external-news.db` before
migrating. Set `MONGODB_URI` in the ignored root `.env` file and run:

```bash
npm run db:migrate:external-news
```

The migration reads `EXTERNAL_NEWS_DATABASE_URL` if set, otherwise it reads
`file:./data/external-news.db`. It imports articles and non-lock metadata with
insert-only upserts, so existing MongoDB records are not overwritten and reruns
are safe. Temporary synchronization lock state is deliberately not imported.
The script reports source/imported/target counts and leaves the SQLite file
untouched so you can verify MongoDB before archiving or deleting the old file.

## First-party advertisements

Direct customer campaigns and CODE BIRUNI house promotions are managed at
`/admin/advertising`; Google AdSense is not used. Advertisers, scheduled
campaigns, creatives, targeting, placement dimensions/capacity, and the global
display switch are stored in MongoDB. The ten built-in placement IDs are
available in the placement manager, with support for additional configured
slots. House campaigns only serve when no matching active customer creative is
available for that slot and target.

Set `ADVERTISEMENT_TRACKING_SECRET` to a random value of at least 32 characters
to serve tracked ads. The app signs short-lived tokens, accepts impressions
after a creative is at least half visible for one second, and routes clicks
through a server-side destination lookup (no client-supplied redirect URL).
Events are HMAC-keyed and deduplicated per creative, event type, and visitor
per UTC day; raw IP addresses are not stored. Campaign analytics show
impressions, clicks, and CTR. Advertisers have no access to the shared admin
management screen; only roles with `advertisement.manage` can manage campaigns.
Run `npm run test:advertising` for targeting, slot, token, deduplication,
content insertion, and CTR behavior tests.

The protected admin page is `/admin/external-news` and requires the existing
`api.manage` permission. It shows MongoDB storage usage, quota usage, sync state,
and cached articles, and supports manual sync and deletion. Homepage requests
refresh the latest NewsData.io batch of 10 articles before reading the MongoDB
cache; the daily limit remains capped at 200 provider requests. The Next.js Route
Handler at `/api/cron/external-news` accepts `GET` or `POST` with
`Authorization: Bearer <CRON_SECRET>`. Schedule it according to
`NEWSDATA_MIN_FETCH_INTERVAL`; it will not send provider requests sooner.

## CMS, SEO, and PWA

Manage website branding, theme colors, contact details, SEO defaults, footer
content, social links, newsletter copy, and a nested header menu at
`/admin/settings`. Edit the About, Contact, Privacy, Terms, Editorial,
Advertisement, Submission, and custom pages at `/admin/pages`. Built-in pages
start as drafts and must be reviewed and published before appearing publicly.
Contact messages are rate-limited, stored in MongoDB, and searchable at
`/admin/contact-messages`; recorded replies are editorial records and are not
sent by email because no outbound mail provider is configured.

Published CMS pages, categories, and original news receive canonical,
Open Graph, Twitter, and metadata defaults. News pages include NewsArticle and
breadcrumb JSON-LD. `/sitemap.xml`, `/robots.txt`, and `/feed.xml` are generated
from published records; the RSS feed includes original newsroom articles only.
Set `NEXT_PUBLIC_APP_URL` to the canonical production origin.

The app manifest uses the live website name, short name, description, colors,
logo, favicon, language, and theme settings. The root service worker caches
public navigation pages network-first for up to five days, static assets
cache-first, and images cache-first with a 30-day age and 100-entry limit.
Admin, API, submission, and authenticated/private responses are excluded.
Mutations are network-only. Cached public pages can be revisited offline; an
offline fallback, last-online/cache timestamp, install prompt, and update
notification are provided. Theme choice (light, dark, or system) is persisted
per device.

Optional Web Push requires all of `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`. Generate a VAPID key pair with
`npx web-push generate-vapid-keys`; keep the private key server-side. Visitors
can opt in to breaking-news, live-sports, new-video, and announcement topics
from the footer. Permission is requested only after the visitor presses the
enable button. Push alerts are sent for published breaking stories, newly
discovered channel videos, source-reported live-match transitions, and
administrator announcements. Expired subscriptions are deactivated.

## Industry, sports and financial information

The public industrial-news section is `/industry`. Its categories are seeded
under the `Industry` root and use the existing unlimited hierarchical category
system. Editors can add nested or custom industry topics in `/admin/categories`
and assign stories to those topics. Sports coverage is available at `/sports`.

TheSportsDB is used only for source-reported schedules, results and scores.
Its adapter stores provider IDs, source attribution and fetch timestamps,
deduplicates events, retains score/status snapshots, and expires only its
external event cache after seven days. The provider manager serializes syncs,
enforces a 28-request per-minute ceiling and a conservative 1,200-request
daily ceiling, and the cron job requests no more often than its configured
15–240 minute interval. A live badge requires an explicit active status from
TheSportsDB and a fetch no older than 15 minutes; the free provider's schedule
is not presented as a dedicated live-score service. No team artwork is
re-published. Manual schedules and results are attributed separately.

The protected Sports admin module is `/admin/sports` (`market.manage`).
`/api/cron/sports` accepts `GET` or `POST` with
`Authorization: Bearer <CRON_SECRET>` for scheduled sync and expired-cache
cleanup. Configure a scheduler to call it every 15–240 minutes. Manual sync,
provider settings, cache cleanup and manual event entry are available in the
dashboard.

## YouTube videos

Manage channels and video visibility at `/admin/videos` (`youtube.manage`).
The protected `/api/cron/youtube` Route Handler accepts `GET` or `POST` with
`Authorization: Bearer <CRON_SECRET>`. Configure `YOUTUBE_API_KEY` for metadata
enrichment and optionally set `YOUTUBE_CHANNEL_ID` to bootstrap an initial
channel; additional channels are managed in the dashboard. Channel RSS discovers
recent uploads without using Data API quota. The app batches `videos.list`
requests, reserves at most 9,000 requests per UTC day, and serializes cron and
manual work with a MongoDB lock. The configured sync interval is enforced by
the route.

Video playback uses YouTube's official privacy-enhanced embed and links back to
YouTube. The app does not download, proxy, or rehost videos. API-derived
metadata is refreshed within 25 days and hidden/cleared after 30 days if it
cannot be refreshed. Public video lists are separated by channel; only combine
channels publicly when they meet YouTube's same-content-owner policy.

## User submissions and moderation

The Bengali public submission form is `/submit-news`. Optional images are
validated by file signature, limited to 5 MB each, uploaded server-side to
Cloudinary, and never expose Cloudinary credentials. Submission and upload
endpoints have hashed-key MongoDB rate limits. Article HTML is sanitized before
storage and publication. New submissions remain private and notify active
administrators in the in-app notification collection.

Review submissions at `/admin/submissions`. Administrators can review, request
corrections, reject, approve, edit, and publish submissions. Every status
change and editorial edit is appended to moderation history and logged. Public
submitters receive an on-page receipt. Correction requests create a one-use,
14-day correction link in the administrator inbox. No outbound email provider
is configured.

Gold prices, exchange rates, and DSE/CSE quotes use source-attributed,
append-only manual or delayed records until a provider with suitable public
redistribution rights is verified. Public pages never invent prices, scores or
market status. Gold's per-gram amount is derived from the entered per-bhori
price using 11.664 grams per bhori. `/markets` shows source, quote time and
whether records are manual, delayed, cached or live. Historical records and
DSE/CSE summaries are managed at `/admin/gold`,
`/admin/exchange-rates`, and `/admin/stock-market`; provider availability is
documented at `/admin/market-apis`.

With `MONGODB_URI` configured, seed the initial Bengali categories with:

```bash
npm run db:seed:categories
```

The seed is safe to rerun and does not overwrite existing category edits.
`npm run test:models` checks model registrations, references, indexes, news
source validation, and category seed consistency without connecting to MongoDB.
`npm run test:external-news` covers provider normalization and pagination,
quota limits, and stable feed ordering without connecting to MongoDB.

## Project structure

```text
app/                  App Router pages, layouts, and route handlers
components/ui/        Reusable UI primitives and shadcn/ui-compatible components
models/               Server-only Mongoose schemas and model exports
repositories/         Validated, minimal database read methods
constants/             Initial category seed data
scripts/               Database seed commands
tests/                 Mongoose schema tests
lib/                  Server integrations, environment validation, and utilities
providers/            Client-side application providers
validators/           Shared Zod schemas
proxy.ts              Clerk request integration when credentials are configured
```

The existing root-level `app/` directory is intentional; Next.js supports it
without requiring a `src/` directory. Add API endpoints as Route Handlers under
`app/api/`, keep business logic out of route files, and place database access
behind server-only modules.

Clerk authentication routes live under `/admin/login` and `/admin/sign-up`.
The protected dashboard is `/admin`, with account management at
`/admin/profile`. MongoDB stores the authoritative role and active state.

## Available checks

- `npm run lint` — ESLint
- `npx tsc --noEmit` — TypeScript check
- `npm run test:models` — Mongoose model checks
- `npm run test:external-news` — external news provider and pagination checks
- `npm run test:sports` — sports provider normalization and schedule parsing
- `npm run test:youtube` — YouTube RSS and Data API normalization and quota checks
- `npm run test:submissions` — submission workflow transition checks
- `npm run build` — production build

TheSportsDB is the only sports schedule provider currently enabled. Other
market feeds remain unavailable until their data and redistribution terms are
verified; use the protected manual/delayed entry workflow instead.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

The interface uses Google Sans for Latin text, Tiro Bangla for Bengali text, and
Luxurious Roman for serif display accents, loaded from Google Fonts in the global
stylesheet.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

Set `MONGODB_URI` in the Vercel project's server-side environment variables for
each deployment environment. It must point to the MongoDB database containing
the application data and the migrated external-news cache. No SQLite or Turso
variables are required at runtime. If using MongoDB Atlas, configure network
access for the Vercel deployment. Redeploy after changing environment variables.

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
