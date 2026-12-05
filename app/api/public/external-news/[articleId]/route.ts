import { connection } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import { getExternalNewsArticle } from "@/repositories/external-news";

export async function GET(
  _request: Request,
  context: { params: Promise<{ articleId: string }> },
) {
  await connection();
  try {
    const { articleId } = await context.params;
    return Response.json(
      { article: await getExternalNewsArticle(decodeURIComponent(articleId)) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
