import { apiErrorResponse } from "@/lib/api-error";
import { listPublishedNewsPage } from "@/repositories/news";
import { connection } from "next/server";

export async function GET(request: Request) {
  await connection();
  try {
    const url = new URL(request.url);
    const result = await listPublishedNewsPage({
      limit: url.searchParams.get("limit") ?? 20,
      categoryId: url.searchParams.get("categoryId") ?? undefined,
    });
    return Response.json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
