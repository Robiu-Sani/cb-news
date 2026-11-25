import { listLatestMarketData, listLatestMarketOverviews } from "@/repositories/market-data";
import { connection } from "next/server";

export async function GET() {
  await connection();
  try {
    const [items, overviews] = await Promise.all([
      listLatestMarketData(),
      listLatestMarketOverviews(),
    ]);
    return Response.json({ items, overviews });
  } catch (error) {
    console.error("[api] market data failed", error);
    return Response.json({ error: "Market data unavailable." }, { status: 503 });
  }
}
