import { connection } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import { listExternalNewsSources } from "@/repositories/external-news";

export async function GET() {
  await connection();
  try {
    return Response.json(
      { sources: await listExternalNewsSources() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
