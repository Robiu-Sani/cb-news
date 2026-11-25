import { connectToDatabase } from "@/lib/mongodb";
import { MarketData } from "@/models/market-data";
import { connection } from "next/server";

export async function GET() {
  await connection();
  try {
    await connectToDatabase();
    const items = await MarketData.find()
      .sort({ quotedAt: -1 })
      .limit(30)
      .lean()
      .exec();
    return Response.json({ items });
  } catch (error) {
    console.error("[api] market data failed", error);
    return Response.json({ error: "Market data unavailable." }, { status: 503 });
  }
}
