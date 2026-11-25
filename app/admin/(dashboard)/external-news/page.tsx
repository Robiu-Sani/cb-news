import { ExternalNewsManager } from "@/components/admin/external-news-manager";
import { requirePermission } from "@/lib/clerk";
import { getExternalNewsProviderStatuses } from "@/lib/external-news/service";

export default async function ExternalNewsAdminPage() {
  await requirePermission("api.manage");
  const providers = await getExternalNewsProviderStatuses();

  return (
    <section className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">
          PROVIDER CONTROL
        </p>
        <h1 className="mt-2 text-3xl font-semibold">External News</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Monitor provider quotas, cached articles, pagination, and scheduled
          fetches. Imported records contain short summaries and publisher links,
          never full article text.
        </p>
      </header>
      <ExternalNewsManager providers={providers} />
    </section>
  );
}
