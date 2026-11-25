import { MarketDataManager } from "@/components/admin/market-data-manager";
import { requirePermission } from "@/lib/clerk";
import { listMarketDataHistory } from "@/repositories/market-data";

export default async function AdminExchangeRatesPage() {
  await requirePermission("market.manage");
  const items = await listMarketDataHistory(["exchange-rate"]);
  return (
    <section className="mx-auto w-full max-w-6xl">
      <h1 className="mb-2 text-3xl font-semibold">Exchange rates</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Add manually verified or redistribution-permitted rates. A free public
        API with non-redistribution terms is intentionally not used.
      </p>
      <MarketDataManager kind="exchange-rate" items={items} />
    </section>
  );
}
