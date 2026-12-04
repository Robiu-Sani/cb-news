import "server-only";

import { randomUUID, createHash } from "node:crypto";

import { ApiError } from "@/lib/api-error";
import {
  getExternalNewsDatabase,
  getExternalNewsMaxStorage,
  getMeta,
  setMeta,
} from "@/lib/external-news/sqlite";

const EXTERNAL_NEWS_BATCH_SIZE = 10;
let syncRunning = false;

export interface ExternalNewsProviderStatus {
  key: "newsdata";
  name: string;
  enabled: boolean;
  isConfigured: boolean;
  dailyQuota: number;
  requestsToday: number;
  creditsUsedToday: number;
  remainingCredits: number;
  cacheTtlDays: number;
  hasMore: boolean;
  lastFetchedAt?: Date;
  lastAttemptAt?: Date;
  lastError?: string;
  cachedArticleCount: number;
}

function timezoneDay(timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const value = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";
    return `${value("year")}-${value("month")}-${value("day")}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function paidPlaceholder(value: unknown): boolean {
  return (
    typeof value === "string" &&
    value.trim().toUpperCase() === "ONLY AVAILABLE IN PAID PLANS"
  );
}

function textValue(value: unknown, maximum = 2000): string | null {
  if (typeof value !== "string" || paidPlaceholder(value)) return null;
  const clean = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return clean ? clean.slice(0, maximum) : null;
}

function jsonValue(value: unknown): string {
  if (Array.isArray(value)) {
    return JSON.stringify(
      value
        .filter((item): item is string => typeof item === "string")
        .map((item) => textValue(item, 200)!)
        .filter(Boolean),
    );
  }
  return "[]";
}

function objectJsonValue(value: unknown): string {
  return value && typeof value === "object" && !Array.isArray(value)
    ? JSON.stringify(value)
    : "{}";
}

function parseDateValue(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeSlug(value: unknown): string | null {
  const title = textValue(value, 220);
  if (!title) return null;
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180) || null;
}

function normalizeArticle(raw: unknown, fetchedAt: string) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const article = raw as Record<string, unknown>;
  const link = textValue(article.link, 4096);
  const title = textValue(article.title, 220);
  if (!link || !title) return null;

  let originalUrl: string;
  try {
    const url = new URL(link);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    originalUrl = url.toString();
  } catch {
    return null;
  }

  const articleId =
    textValue(article.article_id, 240) ??
    createHash("sha256").update(originalUrl).digest("hex");
  const sourceName =
    textValue(article.source_name, 160) ??
    textValue(article.source_id, 160) ??
    "NewsData.io";

  return {
    id: randomUUID(),
    articleId,
    title,
    slug: normalizeSlug(title),
    link: originalUrl,
    description: textValue(article.description, 400),
    content: textValue(article.content, 10000),
    keywords: jsonValue(article.keywords),
    creator: jsonValue(article.creator),
    language: textValue(article.language, 12),
    country: jsonValue(article.country),
    category: jsonValue(article.category),
    datatype: textValue(article.datatype, 80),
    pubDate: parseDateValue(article.pubDate),
    pubDateTZ: textValue(article.pubDateTZ, 80),
    fetchedAt,
    imageUrl: textValue(article.image_url, 4096),
    videoUrl: textValue(article.video_url, 4096),
    sourceId: textValue(article.source_id, 160),
    sourceName,
    sourceUrl: textValue(article.source_url, 4096),
    sourceIcon: textValue(article.source_icon, 4096),
    sourcePriority:
      typeof article.source_priority === "number"
        ? article.source_priority
        : null,
    sentiment: textValue(article.sentiment, 80),
    sentimentStats: objectJsonValue(article.sentiment_stats),
    aiTag: jsonValue(article.ai_tag),
    aiRegion: jsonValue(article.ai_region),
    aiOrg: jsonValue(article.ai_org),
    aiSummary: textValue(article.ai_summary, 400),
    isDuplicate: article.duplicate === true || article.duplicate === 1 ? 1 : 0,
  };
}

function acquireSyncLock(): string | null {
  if (syncRunning) return null;
  syncRunning = true;
  const db = getExternalNewsDatabase();
  const token = randomUUID();
  const acquire = db.transaction(() => {
    const now = new Date();
    const lockUntil = getMeta("sync_locked_until");
    if (lockUntil && new Date(lockUntil).getTime() > now.getTime()) return false;
    setMeta("sync_lock_token", token);
    setMeta("sync_locked_until", new Date(now.getTime() + 300_000).toISOString());
    return true;
  });
  if (!acquire.immediate()) {
    syncRunning = false;
    return null;
  }
  return token;
}

function releaseSyncLock(token: string): void {
  const db = getExternalNewsDatabase();
  const release = db.transaction(() => {
    if (getMeta("sync_lock_token") !== token) return;
    setMeta("sync_locked_until", new Date(0).toISOString());
    db.prepare("DELETE FROM external_news_meta WHERE key = 'sync_lock_token'").run();
  });
  release.immediate();
  syncRunning = false;
}

function effectiveDailyLimit(): number {
  const configured = Number.parseInt(process.env.NEWSDATA_DAILY_LIMIT ?? "", 10);
  const dailyLimit = Number.isInteger(configured) && configured > 0
    ? Math.min(configured, 200)
    : 200;
  return dailyLimit;
}

function resetQuotaIfNeeded(day: string): { requests: number; limit: number } {
  const quotaDay = getMeta("quota_day");
  if (quotaDay !== day) {
    setMeta("quota_day", day);
    setMeta("requests_day_count", "0");
  }
  const requests = Number(getMeta("requests_day_count") ?? 0);
  const limit = effectiveDailyLimit();
  setMeta("effective_daily_limit", String(limit));
  return { requests, limit };
}

function storeArticles(articles: unknown[], fetchedAt: string) {
  const db = getExternalNewsDatabase();
  const insert = db.prepare(`
    INSERT INTO external_articles (
      id, articleId, title, slug, link, description, content, keywords, creator,
      language, country, category, datatype, pubDate, pubDateTZ, fetchedAt,
      imageUrl, videoUrl, sourceId, sourceName, sourceUrl, sourceIcon,
      sourcePriority, sentiment, sentimentStats, aiTag, aiRegion, aiOrg,
      aiSummary, isDuplicate, createdAt, updatedAt
    ) VALUES (
      @id, @articleId, @title, @slug, @link, @description, @content, @keywords, @creator,
      @language, @country, @category, @datatype, @pubDate, @pubDateTZ, @fetchedAt,
      @imageUrl, @videoUrl, @sourceId, @sourceName, @sourceUrl, @sourceIcon,
      @sourcePriority, @sentiment, @sentimentStats, @aiTag, @aiRegion, @aiOrg,
      @aiSummary, @isDuplicate, @createdAt, @updatedAt
    )
    ON CONFLICT(articleId) DO UPDATE SET
      title = CASE WHEN excluded.title IS NULL THEN external_articles.title ELSE excluded.title END,
      description = CASE WHEN excluded.description IS NULL THEN external_articles.description ELSE excluded.description END,
      content = CASE WHEN excluded.content IS NULL THEN external_articles.content ELSE excluded.content END,
      keywords = CASE WHEN excluded.keywords = '[]' THEN external_articles.keywords ELSE excluded.keywords END,
      creator = CASE WHEN excluded.creator = '[]' THEN external_articles.creator ELSE excluded.creator END,
      language = COALESCE(excluded.language, external_articles.language),
      country = CASE WHEN excluded.country = '[]' THEN external_articles.country ELSE excluded.country END,
      category = CASE WHEN excluded.category = '[]' THEN external_articles.category ELSE excluded.category END,
      pubDate = COALESCE(excluded.pubDate, external_articles.pubDate),
      imageUrl = COALESCE(excluded.imageUrl, external_articles.imageUrl),
      videoUrl = COALESCE(excluded.videoUrl, external_articles.videoUrl),
      sourceName = COALESCE(excluded.sourceName, external_articles.sourceName),
      sourceIcon = COALESCE(excluded.sourceIcon, external_articles.sourceIcon),
      sentimentStats = CASE WHEN excluded.sentimentStats = '{}' THEN external_articles.sentimentStats ELSE excluded.sentimentStats END,
      aiSummary = COALESCE(excluded.aiSummary, external_articles.aiSummary),
      fetchedAt = excluded.fetchedAt,
      updatedAt = excluded.updatedAt
  `);

  let insertedCount = 0;
  let duplicateCount = 0;
  let rejectedCount = 0;
  const transaction = db.transaction((items: unknown[]) => {
    for (const raw of items) {
      const article = normalizeArticle(raw, fetchedAt);
      if (!article) {
        rejectedCount++;
        continue;
      }
      const existed = db.prepare("SELECT 1 FROM external_articles WHERE articleId = ?")
        .get(article.articleId);
      const result = insert.run({
        ...article,
        createdAt: fetchedAt,
        updatedAt: fetchedAt,
      });
      if (existed) duplicateCount++;
      else if (result.changes > 0) insertedCount++;
    }
  });
  transaction(articles);

  const maximum = getExternalNewsMaxStorage();
  const retained = db.prepare("SELECT COUNT(*) AS total FROM external_articles").get() as { total: number };
  if (retained.total > maximum) {
    const excess = retained.total - maximum;
    db.prepare(`
      DELETE FROM external_articles
      WHERE id IN (
        SELECT id FROM external_articles
        ORDER BY COALESCE(pubDate, fetchedAt) ASC, fetchedAt ASC
        LIMIT ?
      )
    `).run(excess);
  }

  return { insertedCount, duplicateCount, rejectedCount };
}

export async function syncExternalNews(
  mode: "refresh" | "next" = "refresh",
  options: { bypassMinimumInterval?: boolean } = {},
) {
  const lockToken = acquireSyncLock();
  if (!lockToken) {
    throw new ApiError("External news synchronization is already running.", 409);
  }

  const apiKey = process.env.NEWSDATA_API_KEY?.trim();
  if (!apiKey) {
    releaseSyncLock(lockToken);
    setMeta("last_sync_status", "error");
    setMeta("last_api_error", "NEWSDATA_API_KEY is not configured.");
    throw new ApiError("NEWSDATA_API_KEY is not configured.", 503);
  }

  const now = new Date();
  const timezone = process.env.EXTERNAL_NEWS_TIMEZONE?.trim() || "Asia/Dhaka";
  const day = timezoneDay(timezone);
  const quota = resetQuotaIfNeeded(day);
  const lastAttempt = getMeta("last_attempt_at");
  const interval = Number.parseInt(process.env.NEWSDATA_MIN_FETCH_INTERVAL ?? "", 10);
  const minimumInterval =
    (Number.isInteger(interval) && interval >= 0 ? interval : 300) * 1000;
  if (
    !options.bypassMinimumInterval &&
    lastAttempt &&
    now.getTime() - new Date(lastAttempt).getTime() < minimumInterval
  ) {
    releaseSyncLock(lockToken);
    throw new ApiError("Minimum synchronization interval has not elapsed.", 409);
  }
  if (quota.requests >= quota.limit) {
    releaseSyncLock(lockToken);
    setMeta("last_sync_status", "quota-exhausted");
    setMeta("last_api_error", "Daily API quota exhausted.");
    throw new ApiError("Daily API quota exhausted.", 429);
  }

  const nextAllowed = getMeta("next_allowed_at");
  if (nextAllowed && new Date(nextAllowed).getTime() > now.getTime()) {
    releaseSyncLock(lockToken);
    throw new ApiError("Temporary provider backoff is active.", 429);
  }

  const savedNextPage = getMeta("provider_next_page");
  const url = new URL("https://newsdata.io/api/1/latest");
  url.searchParams.set("apikey", apiKey);
  url.searchParams.set("language", "bn");
  url.searchParams.set("country", "bd");
  url.searchParams.set("size", String(EXTERNAL_NEWS_BATCH_SIZE));
  if (mode === "next" && savedNextPage) url.searchParams.set("page", savedNextPage);

  setMeta("last_attempt_at", now.toISOString());
  setMeta("requests_day_count", String(quota.requests + 1));

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(`NewsData.io returned HTTP ${response.status}.`);
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new Error("NewsData.io returned an invalid response.");
    }
    const result = payload as Record<string, unknown>;
    if (result.status === "error") {
      throw new Error(textValue(result.message, 400) ?? "NewsData.io request failed.");
    }
    if (!Array.isArray(result.results)) {
      throw new Error("NewsData.io response contained no valid results array.");
    }

    const fetchedAt = new Date().toISOString();
    const stored = storeArticles(result.results, fetchedAt);
    const nextPage =
      typeof result.nextPage === "string" && result.nextPage.trim()
        ? result.nextPage.trim()
        : null;
    setMeta("provider_next_page", nextPage ?? "");
    setMeta("last_successful_sync", fetchedAt);
    setMeta("last_sync_status", "success");
    setMeta("last_api_error", "");
    setMeta("next_allowed_at", "");
    setMeta("consecutive_failures", "0");

    return {
      provider: "newsdata",
      fetchedCount: result.results.length,
      nextPage,
      hasMore: Boolean(nextPage),
      ...stored,
    };
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : "NewsData.io request failed.";
    const safeMessage = apiKey
      ? rawMessage.replaceAll(apiKey, "[redacted]").slice(0, 1000)
      : rawMessage.slice(0, 1000);
    const failures = Number(getMeta("consecutive_failures") ?? 0) + 1;
    const backoffSeconds = Math.min(3600, 300 * 2 ** Math.min(failures - 1, 4));
    setMeta("consecutive_failures", String(failures));
    setMeta(
      "next_allowed_at",
      new Date(Date.now() + backoffSeconds * 1000).toISOString(),
    );
    setMeta("last_sync_status", "error");
    setMeta("last_api_error", safeMessage);
    console.error("[external-news] Synchronization failed", safeMessage);
    throw new ApiError(safeMessage, 502);
  } finally {
    releaseSyncLock(lockToken);
  }
}

export async function fetchScheduledExternalNews() {
  return syncExternalNews("refresh");
}

export async function getExternalNewsProviderStatuses() {
  const db = getExternalNewsDatabase();
  const count = (db.prepare("SELECT COUNT(*) AS total FROM external_articles").get() as { total: number }).total;
  const quotaDay = timezoneDay(process.env.EXTERNAL_NEWS_TIMEZONE?.trim() || "Asia/Dhaka");
  const storedDay = getMeta("quota_day");
  const requestsToday =
    storedDay === quotaDay ? Number(getMeta("requests_day_count") ?? 0) : 0;
  const limit = effectiveDailyLimit();
  const configured = Boolean(process.env.NEWSDATA_API_KEY?.trim());
  return [
    {
      key: "newsdata" as const,
      name: "NewsData.io",
      enabled: configured,
      isConfigured: configured,
      dailyQuota: limit,
      requestsToday,
      creditsUsedToday: requestsToday,
      remainingCredits: Math.max(0, limit - requestsToday),
      cacheTtlDays: 5,
      hasMore: Boolean(getMeta("provider_next_page")),
      lastFetchedAt: getMeta("last_successful_sync")
        ? new Date(getMeta("last_successful_sync")!)
        : undefined,
      lastAttemptAt: getMeta("last_attempt_at")
        ? new Date(getMeta("last_attempt_at")!)
        : undefined,
      lastError: getMeta("last_api_error") || undefined,
      cachedArticleCount: count,
    },
  ];
}

export function deleteExternalNewsArticle(articleId: string): void {
  const result = getExternalNewsDatabase()
    .prepare("DELETE FROM external_articles WHERE articleId = ?")
    .run(articleId);
  if (result.changes !== 1) throw new ApiError("External article not found.", 404);
}
