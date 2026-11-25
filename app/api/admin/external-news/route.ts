import { z } from "zod";
import { connection } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import { requirePermission } from "@/lib/clerk";
import {
  clearExpiredExternalNewsCache,
  fetchExternalNewsBatch,
  getExternalNewsProviderStatuses,
  updateExternalNewsProviderSettings,
} from "@/lib/external-news/service";

const providerSchema = z.enum(["newsdata", "google-news"]);
const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.enum(["fetch", "next"]),
    provider: providerSchema,
  }),
  z.object({
    action: z.literal("settings"),
    provider: providerSchema,
    settings: z.object({
      enabled: z.boolean(),
      dailyQuota: z.number().int().min(1).max(200).nullable(),
      cacheTtlDays: z.number().int().min(3).max(7),
    }),
  }),
  z.object({
    action: z.literal("clear-expired"),
    provider: providerSchema.optional(),
  }),
]);

export async function GET() {
  await connection();
  try {
    await requirePermission("api.manage");
    const providers = await getExternalNewsProviderStatuses();
    return Response.json({ providers }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    await requirePermission("api.manage");
    const input = actionSchema.parse(await request.json());

    if (input.action === "fetch" || input.action === "next") {
      const result = await fetchExternalNewsBatch(
        input.provider,
        input.action === "fetch" ? "refresh" : "next",
      );
      return Response.json({ result });
    }

    if (input.action === "settings") {
      await updateExternalNewsProviderSettings(input.provider, input.settings);
      return Response.json({ success: true });
    }

    const result = await clearExpiredExternalNewsCache(input.provider);
    return Response.json({ result });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
