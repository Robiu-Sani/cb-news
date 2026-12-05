import { connection } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import { requirePermission } from "@/lib/auth";
import {
  getExternalNewsProviderStatuses,
  deleteExternalNewsArticle,
  syncExternalNews,
} from "@/lib/external-news/service";
import { getExternalNewsStats } from "@/repositories/external-news";

export async function GET() {
  await connection();
  try {
    await requirePermission("api.manage");
    const providers = await getExternalNewsProviderStatuses();
    return Response.json(
      { providers, stats: await getExternalNewsStats() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    await requirePermission("api.manage");
    const body: unknown = await request.json().catch(() => ({}));
    const mode =
      body && typeof body === "object" && "mode" in body && body.mode === "next"
        ? "next"
        : "refresh";
    return Response.json({ result: await syncExternalNews(mode) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  await connection();
  try {
    await requirePermission("api.manage");
    const articleId = new URL(request.url).searchParams.get("articleId");
    if (!articleId) return Response.json({ error: "articleId is required." }, { status: 400 });
    await deleteExternalNewsArticle(articleId);
    return Response.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
