import { connectToDatabase } from "@/lib/mongodb";
import { Advertisement } from "@/models/advertisement";
import { connection } from "next/server";

export async function GET(request: Request) {
  await connection();
  try {
    await connectToDatabase();
    const placement = new URL(request.url).searchParams.get("placement");
    const now = new Date();
    const query: Record<string, unknown> = {
      status: "active",
      deletedAt: null,
      $or: [
        { startsAt: { $lte: now }, endsAt: { $gte: now } },
        { startsAt: null, endsAt: null },
      ],
    };
    if (placement) query.placement = placement;

    const items = await Advertisement.find(query)
      .sort({ createdAt: -1 })
      .limit(10)
      .lean()
      .exec();
    return Response.json({ items });
  } catch (error) {
    console.error("[api] advertisements failed", error);
    return Response.json({ error: "Advertisements unavailable." }, { status: 503 });
  }
}
