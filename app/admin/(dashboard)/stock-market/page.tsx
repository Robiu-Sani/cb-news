import { MarketDataManager } from "@/components/admin/market-data-manager";
import { requirePermission } from "@/lib/clerk";
import {
  listMarketDataHistory,
  listMarketOverviewHistory,
} from "@/repositories/market-data";

export default async function AdminStockMarketPage() {
  await requirePermission("market.manage");
  const [records, overviews] = await Promise.all([
    listMarketDataHistory(["stock", "index"]),
    listMarketOverviewHistory(),
  ]);
  return (
    <section className="mx-auto w-full max-w-6xl">
      <h1 className="mb-2 text-3xl font-semibold">DSE / CSE market data</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        No public feed with verified redistribution rights is configured.
        Enter source-attributed market indices, quotes, gainers, losers and
        market summaries; values remain historical and are never fabricated.
      </p>
      <MarketDataManager kind="index" items={records} overviews={overviews} />
    </section>
  );
}
