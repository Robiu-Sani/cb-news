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
2. Copy `.env.example` to `.env.local` and add credentials for the services you
   intend to use.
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
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk authentication; configure both together. |
| `CLERK_WEBHOOK_SIGNING_SECRET` or `CLERK_WEBHOOK_SECRET` | Signed Clerk webhook synchronization. |
| `SUPER_ADMIN_CLERK_IDS` | Optional comma-separated Clerk IDs bootstrapped as super-admin on first sync. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-side Cloudinary access; configure all three together. |
| `NEWSDATA_API_KEY` | Optional NewsData.io integration. |
| `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID` | Optional YouTube Data API integration. |
| `GOLD_PRICE_API_KEY` | Optional gold-price provider integration. |
| `STOCK_MARKET_API_KEY` | Optional stock-market provider integration. |
| `MARKET_API_KEY`, `MARKET_API_BASE_URL` | Optional market-data integration; configure together. |
| `CRON_SECRET` | Secret used to authorize scheduled-job requests. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional Upstash REST cache; configure together. |
| `NEWS_CACHE_TTL_DAYS` | External article cache lifetime; 3–7 days (defaults to 5). |

Next.js loads root `.env*` files automatically. Never commit `.env`, `.env.local`,
or any other secret-bearing environment file. `.env.example` contains variable
names and safe defaults only. Only `NEXT_PUBLIC_` variables are intended for
browser access; all service credentials remain server-side.

## Database layer

The server-only Mongoose models include the newsroom, account, category,
advertising, settings, contact, video, provider cache, market, submission,
subscriber, bookmark, notification, navigation, activity, and push-subscription
collections. News and nested categories have stable references and indexes.
Provider-imported news is tagged separately and deduplicated by provider name
and external article ID. External provider articles are stored separately and
deduplicated by provider article ID and a normalized original-URL hash. Only
external articles have an expiry index; published newsroom articles are never
removed by external cache expiration.

## External news

The external news engine runs inside this Next.js application. NewsData.io
requests use `NEWSDATA_API_KEY`, Bengali (`bn`), and Bangladesh (`bd`), with a
fixed batch size of ten. Its default daily credit budget is 200; the provider
manager conservatively reserves ten credits for a request, records returned
article credits on success, and retains the full reservation on errors. Daily
requests and credits are persisted in MongoDB. Google News is consumed only
through its Bengali Bangladesh RSS feed and does not use a provider credit
budget.

Provider cursors, settings, quotas, and request locks are shared through
MongoDB, so concurrent admin/cron/on-demand fetches cannot duplicate a batch.
Public pages read cached records only. An explicit "more stories" request may
fill an exhausted cache, with the same shared six-hour cooldown, lock, and
quota guard used by the scheduled route; it does not fetch for each visitor.
The feed uses a stable randomized cursor, prioritizes newer stories, and
preserves filters across pagination.
External stories link directly to the publisher and display attribution plus
short provider summaries; full article text and article images are not stored.

The protected admin page is `/admin/external-news` and requires the existing
`api.manage` permission. It supports provider toggles, quota/TTL settings,
manual refresh, next-page fetches, status, and expired-cache cleanup. The
Next.js Route Handler at `/api/cron/external-news` accepts `GET` or `POST` with
`Authorization: Bearer <CRON_SECRET>`. Schedule it no more often than every
six hours; the handler also enforces that minimum interval in MongoDB. MongoDB's
TTL monitor removes expired external articles automatically, and the admin
page can remove expired records immediately.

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
Use `SUPER_ADMIN_CLERK_IDS` only to bootstrap initial super-admin accounts.

## Available checks

- `npm run lint` — ESLint
- `npx tsc --noEmit` — TypeScript check
- `npm run test:models` — Mongoose model checks
- `npm run test:external-news` — external news provider and pagination checks
- `npm run build` — production build

External integrations are configuration-ready, not live data sources. Add
provider-specific behavior alongside the feature that needs it, with validated
inputs and explicit error handling.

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

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
