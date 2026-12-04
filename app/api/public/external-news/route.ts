import { apiErrorResponse } from "@/lib/api-error";
import { listExternalNewsPage } from "@/repositories/external-news";
import { connection } from "next/server";

export async function GET(request: Request) {
  await connection();
  try {
    const url = new URL(request.url);
    const input = {
      page: url.searchParams.get("page") ?? 1,
      limit: url.searchParams.get("limit") ?? 30,
      search: url.searchParams.get("search") ?? url.searchParams.get("q") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      source: url.searchParams.get("source") ?? undefined,
      country: url.searchParams.get("country") ?? undefined,
      language: url.searchParams.get("language") ?? undefined,
      keyword: url.searchParams.get("keyword") ?? undefined,
      date: url.searchParams.get("date") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    };
    return Response.json(await listExternalNewsPage(input), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
