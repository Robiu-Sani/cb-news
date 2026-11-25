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
2. Add credentials for the services you intend to use to the root `.env` file.
3. Start the development server with `npm run dev`.
4. Open [http://localhost:3000](http://localhost:3000).

The Phase 1 foundation page works without third-party credentials. Database,
authentication, and media integrations validate their configuration when used.

## Environment variables

| Variables | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public canonical application URL (defaults to localhost). |
| `MONGODB_URI` | MongoDB connection string. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk authentication; configure both together. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-side Cloudinary access; configure all three together. |
| `NEWSDATA_API_KEY` | Optional NewsData.io integration. |
| `YOUTUBE_API_KEY` | Optional YouTube Data API integration. |
| `MARKET_API_KEY`, `MARKET_API_BASE_URL` | Optional market-data integration; configure together. |
| `CRON_SECRET` | Secret used to authorize scheduled-job requests. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional Upstash REST cache; configure together. |

Next.js loads the root `.env` file automatically. Never commit `.env`, `.env.local`,
or any other secret-bearing environment file. Only `NEXT_PUBLIC_` variables are
intended for browser access; all service credentials remain server-side.

## Project structure

```text
app/                  App Router pages, layouts, and route handlers
components/ui/        Reusable UI primitives and shadcn/ui-compatible components
models/               Mongoose schemas and model exports
lib/                  Server integrations, environment validation, and utilities
providers/            Client-side application providers
validators/           Shared Zod schemas
proxy.ts              Clerk request integration when credentials are configured
```

The existing root-level `app/` directory is intentional; Next.js supports it
without requiring a `src/` directory. Add API endpoints as Route Handlers under
`app/api/`, keep business logic out of route files, and place database access
behind server-only modules.

## Available checks

- `npm run lint` — ESLint
- `npx tsc --noEmit` — TypeScript check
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
