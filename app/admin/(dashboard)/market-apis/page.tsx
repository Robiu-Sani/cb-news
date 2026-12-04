import Link from "next/link";

import { requirePermission } from "@/lib/auth";
import { getSportsProviderStatus } from "@/lib/sports/service";

export default async function AdminMarketApisPage() {
  await requirePermission("market.manage");
  const sports = await getSportsProviderStatus();
  return (
    <section className="mx-auto w-full max-w-5xl">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">
          API AND PROVIDER MANAGEMENT
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Market providers</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Providers are enabled only when the API supports the required data
          and public redistribution. Values from unsupported or restrictive
          APIs are not republished.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <article className="rounded border bg-card p-5">
          <h2 className="text-lg font-semibold">{sports.providerName}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {sports.enabled ? "Enabled" : "Disabled"} · {sports.requestsToday}/
            {sports.dailyRequestLimit} self-limited requests today · last sync{" "}
            {sports.lastFetchedAt
              ? new Date(sports.lastFetchedAt).toLocaleString()
              : "never"}
          </p>
          <Link className="mt-4 inline-block text-sm text-primary underline" href="/admin/sports">
            Provider settings and sync
          </Link>
        </article>
        <article className="rounded border bg-card p-5">
          <h2 className="text-lg font-semibold">Gold, FX and DSE/CSE</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Gold and USD/BDT exchange data load automatically from the configured public data APIs. Stock exchange data is shown with its published source and status.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <Link className="text-primary underline" href="/markets">View market data</Link>
          </div>
        </article>
      </div>
    </section>
  );
}
