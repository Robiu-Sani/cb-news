"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requirePermission } from "@/lib/clerk";
import { clearExpiredSportsCache, syncSportsMatches, updateSportsProviderSettings } from "@/lib/sports/service";
import { connectToDatabase } from "@/lib/mongodb";
import { ActivityLog } from "@/models/activity-log";
import { SportsMatch } from "@/models/sports-match";

const sourceUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => value.startsWith("http://") || value.startsWith("https://"))
  .optional()
  .or(z.literal(""));

const manualMatchSchema = z.object({
  sport: z.enum(["cricket", "football", "tennis", "other"]),
  eventName: z.string().trim().min(1).max(220),
  league: z.string().trim().min(1).max(160),
  homeTeam: z.string().trim().min(1).max(160),
  awayTeam: z.string().trim().min(1).max(160),
  homeScore: z.string().trim().max(80).optional(),
  awayScore: z.string().trim().max(80).optional(),
  sourceStatus: z.string().trim().max(80).optional(),
  startsAt: z.date(),
  venue: z.string().trim().max(160).optional(),
  sourceName: z.string().trim().min(1).max(160),
  sourceUrl: sourceUrlSchema,
});

export async function syncSportsAction() {
  await requirePermission("market.manage");
  await syncSportsMatches({ force: true });
  revalidatePath("/sports");
  revalidatePath("/admin/sports");
}

export async function updateSportsProviderAction(formData: FormData) {
  await requirePermission("market.manage");
  const interval = Number(formData.get("syncIntervalMinutes"));
  await updateSportsProviderSettings({
    enabled: formData.get("enabled") === "on",
    syncIntervalMinutes: interval,
  });
  revalidatePath("/admin/sports");
}

export async function clearExpiredSportsCacheAction() {
  await requirePermission("market.manage");
  await clearExpiredSportsCache();
  revalidatePath("/admin/sports");
}

export async function saveManualSportsMatchAction(formData: FormData) {
  const { dbUser } = await requirePermission("market.manage");
  const rawDate = String(formData.get("startsAt") ?? "");
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(rawDate);
  const rawStart = dateParts
    ? new Date(
        Date.UTC(
          Number(dateParts[1]),
          Number(dateParts[2]) - 1,
          Number(dateParts[3]),
          Number(dateParts[4]) - 6,
          Number(dateParts[5]),
        ),
      )
    : new Date(rawDate);
  if (Number.isNaN(rawStart.getTime())) {
    throw new Error("Enter a valid match date and time.");
  }
  const match = manualMatchSchema.parse({
    sport: String(formData.get("sport") ?? ""),
    eventName: String(formData.get("eventName") ?? ""),
    league: String(formData.get("league") ?? ""),
    homeTeam: String(formData.get("homeTeam") ?? ""),
    awayTeam: String(formData.get("awayTeam") ?? ""),
    homeScore: String(formData.get("homeScore") ?? "") || undefined,
    awayScore: String(formData.get("awayScore") ?? "") || undefined,
    sourceStatus: String(formData.get("sourceStatus") ?? "") || undefined,
    startsAt: rawStart,
    venue: String(formData.get("venue") ?? "") || undefined,
    sourceName: String(formData.get("sourceName") ?? ""),
    sourceUrl: String(formData.get("sourceUrl") ?? "").trim() || undefined,
  });
  await connectToDatabase();
  const saved = await SportsMatch.create({
    ...match,
    provider: "manual",
    providerEventId: `manual-${randomUUID()}`,
    sourceUrl: match.sourceUrl || undefined,
    fetchedAt: new Date(),
    isLiveFromSource: false,
  });
  await ActivityLog.create({
    actor: dbUser._id,
    action: "sports-match.create",
    entityType: "SportsMatch",
    entityId: saved._id,
    summary: `Added manual sports event "${match.eventName}".`,
  });
  revalidatePath("/sports");
  revalidatePath("/admin/sports");
}
