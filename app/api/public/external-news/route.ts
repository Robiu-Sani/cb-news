import { apiErrorResponse } from "@/lib/api-error";
import { externalNewsProviderCatalog } from "@/lib/external-news/catalog";
import { fetchExternalNewsOnCacheMiss } from "@/lib/external-news/service";
import { listExternalNewsPage } from "@/repositories/external-news";
import { connection } from "next/server";
import type { ExternalNewsProviderKey } from "@/models/external-news-article";
import { z } from "zod";

const providerSchema = z.enum(["newsdata", "google-news"]);

export async function GET(request: Request) {
  await connection();
  try {
    const url = new URL(request.url);
    const provider = providerSchema
      .optional()
      .parse(url.searchParams.get("provider") ?? undefined);
    const input = {
      limit: url.searchParams.get("limit") ?? 10,
      provider,
      query: url.searchParams.get("q") ?? undefined,
      cursor: url.searchParams.get("cursor") ?? undefined,
    };
    let result = await listExternalNewsPage(input);
    const warnings: string[] = [];

    if (
      url.searchParams.get("demand") === "more" &&
      result.items.length < result.limit
    ) {
      const providers: ExternalNewsProviderKey[] = input.provider
        ? [input.provider]
        : externalNewsProviderCatalog.map(({ key }) => key);
      const fetchResults = await Promise.all(
        providers.map((provider) =>
          fetchExternalNewsOnCacheMiss(provider),
        ),
      );
      warnings.push(
        ...fetchResults.flatMap((fetchResult) =>
          fetchResult && "error" in fetchResult ? [fetchResult.error] : [],
        ),
      );
      result = await listExternalNewsPage(input);
    }

    return Response.json({ ...result, warnings }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
