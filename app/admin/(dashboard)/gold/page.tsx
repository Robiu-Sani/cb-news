import { MarketDataManager } from "@/components/admin/market-data-manager";
import { requirePermission } from "@/lib/clerk";
import { listMarketDataHistory } from "@/repositories/market-data";

export default async function AdminGoldPage() {
  await requirePermission("market.manage");
  const items = await listMarketDataHistory(["gold"]);
  return (
    <section className="mx-auto w-full max-w-6xl">
      <h1 className="mb-2 text-3xl font-semibold">Gold price management</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Enter source-verified 22K, 21K, 18K or traditional per-bhori prices.
        Gram prices on the public page are calculated using 1 bhori = 11.664 g.
      </p>
      <MarketDataManager kind="gold" items={items} />
    </section>
  );
}
