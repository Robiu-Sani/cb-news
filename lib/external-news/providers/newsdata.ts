import "server-only";

import { getServerEnv } from "@/lib/env";
import {
  cleanArticleText,
  isRecord,
  normalizeOriginalUrl,
  parseArticleDate,
  stringValue,
} from "@/lib/external-news/normalize";
import type {
  NewsProviderAdapter,
  NormalizedExternalArticle,
  ProviderStateSnapshot,
  ProviderStatus,
} from "@/lib/external-news/types";

const endpoint = "https://newsdata.io/api/1/latest";

function getApiKey(): string | undefined {
  return getServerEnv().NEWSDATA_API_KEY;
}

function getResponseError(payload: unknown, apiKey: string): string {
  if (!isRecord(payload)) return "NewsData.io returned an invalid response.";
  const message =
    stringValue(payload.message) ??
    stringValue(payload.results) ??
    "NewsData.io request failed.";
  return message.replaceAll(apiKey, "[redacted]").slice(0, 400);
}

export const newsDataProvider: NewsProviderAdapter = {
  key: "newsdata",
  name: "NewsData.io",
  endpoint,
  defaultDailyQuota: 200,

  isConfigured() {
    return Boolean(getApiKey());
  },

  checkQuota(remainingCredits, batchSize) {
    return remainingCredits !== null && remainingCredits >= batchSize;
  },

  async fetchNews(cursor, limit, fetcher = fetch) {
    const apiKey = getApiKey();
    if (!apiKey) throw new Error("NEWSDATA_API_KEY is not configured.");

    const url = new URL(endpoint);
    url.searchParams.set("apikey", apiKey);
    url.searchParams.set("language", "bn");
    url.searchParams.set("country", "bd");
    url.searchParams.set("size", String(limit));
    if (cursor) url.searchParams.set("page", cursor);

    const response = await fetcher(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        `NewsData.io request failed (HTTP ${response.status}): ${getResponseError(payload, apiKey)}`,
      );
    }
    if (!isRecord(payload)) {
      throw new Error("NewsData.io returned an invalid response.");
    }
    if (payload.status === "error") {
      throw new Error(getResponseError(payload, apiKey));
    }

    return {
      articles: Array.isArray(payload.results) ? payload.results.slice(0, limit) : [],
      nextPage: stringValue(payload.nextPage) ?? null,
    };
  },

  normalizeArticle(article): NormalizedExternalArticle | null {
    if (!isRecord(article)) return null;
    const normalizedUrl = normalizeOriginalUrl(article.link);
    const title = cleanArticleText(article.title, 220);
    if (!normalizedUrl || !title) return null;

    const categories = Array.isArray(article.category)
      ? article.category
          .filter((category): category is string => typeof category === "string")
          .map((category) => cleanArticleText(category, 80))
          .filter(Boolean)
          .slice(0, 10)
      : [];
    const sourceName =
      cleanArticleText(article.source_name, 160) ||
      cleanArticleText(article.source_id, 160) ||
      "NewsData.io";

    return {
      articleId:
        cleanArticleText(article.article_id, 240) ||
        normalizedUrl.normalizedUrlHash,
      ...normalizedUrl,
      title,
      summary: cleanArticleText(article.description, 400) || undefined,
      sourceName,
      language: stringValue(article.language) ?? "bn",
      categories,
      publishedAt: parseArticleDate(article.pubDate),
    };
  },

  getNextPage(result) {
    return result.nextPage;
  },

  getStatus(state: ProviderStateSnapshot): ProviderStatus {
    const isConfigured = this.isConfigured();
    return {
      key: this.key,
      name: this.name,
      enabled: state.enabled,
      isConfigured,
      dailyQuota: state.dailyQuota ?? this.defaultDailyQuota,
      requestsToday: state.requestsToday,
      creditsUsedToday: state.creditsUsedToday,
      remainingCredits:
        state.dailyQuota === null
          ? this.defaultDailyQuota === null
            ? null
            : Math.max(0, this.defaultDailyQuota - state.creditsUsedToday)
          : Math.max(0, state.dailyQuota - state.creditsUsedToday),
      cacheTtlDays: state.cacheTtlDays,
      hasMore: state.hasMore,
      lastFetchedAt: state.lastFetchedAt,
      lastAttemptAt: state.lastAttemptAt,
      lastError:
        state.lastError ??
        (isConfigured ? undefined : "NEWSDATA_API_KEY is not configured."),
    };
  },
};
