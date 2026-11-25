"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requirePermission } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { ActivityLog } from "@/models/activity-log";
import { MarketData } from "@/models/market-data";
import { MarketOverview } from "@/models/market-overview";

const sourceUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => value.startsWith("http://") || value.startsWith("https://"))
  .optional()
  .or(z.literal(""));

const marketRecordSchema = z.object({
  kind: z.enum(["gold", "exchange-rate", "stock", "index"]),
  exchange: z.enum(["DSE", "CSE"]).optional(),
  symbol: z.string().trim().min(2).max(24).regex(/^[A-Z0-9_-]+$/),
  name: z.string().trim().min(1).max(160),
  currency: z.string().trim().min(3).max(3).regex(/^[A-Z]{3}$/),
  price: z.number().finite().min(0),
  change: z.number().finite().optional(),
  changePercent: z.number().finite().min(-100).max(1000).optional(),
  unit: z.string().trim().max(40).optional(),
  sourceName: z.string().trim().min(1).max(160),
  sourceUrl: sourceUrlSchema,
  dataStatus: z.enum(["manual", "delayed"]),
  quotedAt: z.date(),
});

const marketOverviewSchema = z.object({
  exchange: z.enum(["DSE", "CSE"]),
  summary: z.string().trim().min(1).max(1200),
  marketStatus: z.enum(["open", "closed", "unknown"]),
  sourceName: z.string().trim().min(1).max(160),
  sourceUrl: sourceUrlSchema,
  dataStatus: z.enum(["manual", "delayed"]),
  observedAt: z.date(),
});

function optionalNumber(value: FormDataEntryValue | null): number | undefined {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) throw new Error("Enter a valid number.");
  return parsed;
}

function optionalUrl(value: FormDataEntryValue | null): string | undefined {
  const raw = String(value ?? "").trim();
  return raw || undefined;
}

function parsedDate(value: FormDataEntryValue | null): Date {
  const raw = String(value ?? "");
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(raw);
  const result = match
    ? new Date(
        Date.UTC(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3]),
          Number(match[4]) - 6,
          Number(match[5]),
        ),
      )
    : new Date(raw);
  if (Number.isNaN(result.getTime())) throw new Error("Enter a valid date and time.");
  return result;
}

export async function saveMarketDataAction(formData: FormData) {
  const { dbUser } = await requirePermission("market.manage");
  const kind = String(formData.get("kind") ?? "");
  const record = marketRecordSchema.parse({
    kind,
    exchange: optionalUrl(formData.get("exchange")) || undefined,
    symbol: String(formData.get("symbol") ?? "").trim().toUpperCase(),
    name: String(formData.get("name") ?? ""),
    currency: String(formData.get("currency") ?? "BDT").trim().toUpperCase(),
    price: optionalNumber(formData.get("price")),
    change: optionalNumber(formData.get("change")),
    changePercent: optionalNumber(formData.get("changePercent")),
    unit: optionalUrl(formData.get("unit")),
    sourceName: String(formData.get("sourceName") ?? ""),
    sourceUrl: optionalUrl(formData.get("sourceUrl")),
    dataStatus: String(formData.get("dataStatus") ?? "manual"),
    quotedAt: parsedDate(formData.get("quotedAt")),
  });
  if (
    (record.kind === "stock" || record.kind === "index") &&
    !record.exchange
  ) {
    throw new Error("Choose DSE or CSE for stock-market records.");
  }
  if (record.kind === "gold" && !record.unit) {
    throw new Error("Specify the gold price unit.");
  }

  await connectToDatabase();
  const saved = await MarketData.create({
    ...record,
    provider: "manual",
    sourceUrl: record.sourceUrl || undefined,
  });
  await ActivityLog.create({
    actor: dbUser._id,
    action: "market-data.create",
    entityType: "MarketData",
    entityId: saved._id,
    summary: `Added ${record.kind} record "${record.symbol}".`,
  });
  revalidatePath("/markets");
  revalidatePath("/api/market");
  revalidatePath("/admin/gold");
  revalidatePath("/admin/exchange-rates");
  revalidatePath("/admin/stock-market");
}

export async function saveMarketOverviewAction(formData: FormData) {
  const { dbUser } = await requirePermission("market.manage");
  const overview = marketOverviewSchema.parse({
    exchange: String(formData.get("exchange") ?? ""),
    summary: String(formData.get("summary") ?? ""),
    marketStatus: String(formData.get("marketStatus") ?? ""),
    sourceName: String(formData.get("sourceName") ?? ""),
    sourceUrl: optionalUrl(formData.get("sourceUrl")),
    dataStatus: String(formData.get("dataStatus") ?? "manual"),
    observedAt: parsedDate(formData.get("observedAt")),
  });
  await connectToDatabase();
  const saved = await MarketOverview.create({
    ...overview,
    sourceUrl: overview.sourceUrl || undefined,
  });
  await ActivityLog.create({
    actor: dbUser._id,
    action: "market-overview.create",
    entityType: "MarketOverview",
    entityId: saved._id,
    summary: `Added ${overview.exchange} market summary.`,
  });
  revalidatePath("/markets");
  revalidatePath("/api/market");
}
