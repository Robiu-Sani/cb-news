import "server-only";

import Parser, { type Item } from "rss-parser";

import {
  cleanArticleText,
  normalizeOriginalUrl,
  parseArticleDate,
} from "@/lib/external-news/normalize";
import type {
  NewsProviderAdapter,
  NormalizedExternalArticle,
  ProviderStateSnapshot,
  ProviderStatus,
} from "@/lib/external-news/types";

const endpoint = "https://news.google.com/rss?hl=bn&gl=BD&ceid=BD:bn";

interface GoogleNewsItem extends Item {
  source?: string | { _: string; $?: { url?: string } };
}

interface GoogleNewsFeed {
  title?: string;
}

const parser = new Parser<GoogleNewsFeed, GoogleNewsItem>({
  customFields: { item: ["source"] },
  timeout: 15_000,
});

export async function parseGoogleNewsFeed(xml: string): Promise<GoogleNewsItem[]> {
  const feed = await parser.parseString(xml);
  return feed.items;
}

export const googleNewsProvider: NewsProviderAdapter = {
  key: "google-news",
  name: "Google News RSS",
  endpoint,
  defaultDailyQuota: null,

  isConfigured() {
    return true;
  },

  checkQuota() {
    return true;
  },

  async fetchNews(cursor, limit, fetcher = fetch) {
    const response = await fetcher(endpoint, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Google News RSS request failed (HTTP ${response.status}).`);
    }

    const xml = await response.text();
    if (xml.length > 2_000_000) {
      throw new Error("Google News RSS response exceeded the size limit.");
    }
    const articles = await parseGoogleNewsFeed(xml);
    const offset = cursor === null ? 0 : Number(cursor);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > articles.length) {
      throw new Error("Google News RSS pagination cursor is invalid.");
    }

    return {
      articles: articles.slice(offset, offset + limit),
      nextPage:
        offset + limit < articles.length ? String(offset + limit) : null,
    };
  },

  normalizeArticle(article): NormalizedExternalArticle | null {
    if (typeof article !== "object" || article === null) return null;
    const item = article as GoogleNewsItem;
    const normalizedUrl = normalizeOriginalUrl(item.link);
    const title = cleanArticleText(item.title, 220);
    if (!normalizedUrl || !title) return null;

    const source = item.source;
    const sourceName =
      cleanArticleText(
        typeof source === "string" ? source : source?._,
        160,
      ) || "Google News";

    return {
      articleId:
        cleanArticleText(item.guid, 240) || normalizedUrl.normalizedUrlHash,
      ...normalizedUrl,
      title,
      summary:
        cleanArticleText(item.contentSnippet ?? item.summary, 400) || undefined,
      sourceName,
      language: "bn",
      categories: (item.categories ?? [])
        .map((category) => cleanArticleText(category, 80))
        .filter(Boolean)
        .slice(0, 10),
      publishedAt: parseArticleDate(item.isoDate ?? item.pubDate),
    };
  },

  getNextPage(result) {
    return result.nextPage;
  },

  getStatus(state: ProviderStateSnapshot): ProviderStatus {
    return {
      key: this.key,
      name: this.name,
      enabled: state.enabled,
      isConfigured: true,
      dailyQuota: null,
      requestsToday: state.requestsToday,
      creditsUsedToday: state.creditsUsedToday,
      remainingCredits: null,
      cacheTtlDays: state.cacheTtlDays,
      hasMore: state.hasMore,
      lastFetchedAt: state.lastFetchedAt,
      lastAttemptAt: state.lastAttemptAt,
      lastError: state.lastError,
    };
  },
};
