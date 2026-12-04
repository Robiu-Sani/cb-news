import { GoldMarketExplorer } from "@/components/public/gold-market-explorer";
import { getGoldMarketData } from "@/lib/market/gold-api";

export async function GoldPriceFeature() {
  const data = await getGoldMarketData();
  return (
    <GoldMarketExplorer
      spot={data.spot}
      goldHistory={data.goldHistory}
      usdBdtHistory={data.usdBdtHistory}
    />
  );
}
