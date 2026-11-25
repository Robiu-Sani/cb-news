import "server-only";

import { Types } from "mongoose";

import { connectToDatabase } from "@/lib/mongodb";
import {
  MarketData,
  type MarketDataFields,
} from "@/models/market-data";
import {
  MarketOverview,
  type MarketOverviewFields,
} from "@/models/market-overview";

export async function listLatestMarketData() {
  await connectToDatabase();
  return MarketData.aggregate<MarketDataFields & { _id: Types.ObjectId }>([
    { $addFields: { kind: { $ifNull: ["$kind", "stock"] } } },
    { $sort: { quotedAt: -1, _id: -1 } },
    {
      $group: {
        _id: {
          kind: "$kind",
          exchange: { $ifNull: ["$exchange", ""] },
          symbol: "$symbol",
        },
        record: { $first: "$$ROOT" },
      },
    },
    { $replaceRoot: { newRoot: "$record" } },
    { $sort: { kind: 1, exchange: 1, symbol: 1 } },
  ]).exec();
}

export async function listLatestMarketOverviews() {
  await connectToDatabase();
  return MarketOverview.aggregate<
    MarketOverviewFields & { _id: Types.ObjectId }
  >([
    { $sort: { observedAt: -1, _id: -1 } },
    { $group: { _id: "$exchange", record: { $first: "$$ROOT" } } },
    { $replaceRoot: { newRoot: "$record" } },
    { $sort: { exchange: 1 } },
  ]).exec();
}

export async function listMarketDataHistory(kinds: MarketDataFields["kind"][]) {
  await connectToDatabase();
  const filter = kinds.includes("stock")
    ? { $or: [{ kind: { $in: kinds } }, { kind: { $exists: false } }] }
    : { kind: { $in: kinds } };
  return MarketData.find(filter)
    .sort({ quotedAt: -1, _id: -1 })
    .limit(200)
    .lean()
    .exec();
}

export async function listMarketOverviewHistory() {
  await connectToDatabase();
  return MarketOverview.find()
    .sort({ observedAt: -1, _id: -1 })
    .limit(100)
    .lean()
    .exec();
}
