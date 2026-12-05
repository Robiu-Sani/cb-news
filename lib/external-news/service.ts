import "server-only";

import { randomUUID, createHash } from "node:crypto";

import { ApiError } from "@/lib/api-error";
import { connectToDatabase } from "@/lib/mongodb";
import { ExternalNewsCacheArticle } from "@/models/external-news-cache-article";
import { ExternalNewsCacheMetadata } from "@/models/external-news-cache-metadata";
import {
  getExternalNewsMaxStorage,
  getMeta,
  setMeta,
} from "@/lib/external-news/database";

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

function stringArrayValue(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => textValue(item, 200))
      .filter((item): item is string => item !== null);
  }
  return [];
}

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function parseDateValue(value: unknown): Date | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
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
    keywords: stringArrayValue(article.keywords),
    creator: stringArrayValue(article.creator),
    language: textValue(article.language, 12),
    country: stringArrayValue(article.country),
    category: stringArrayValue(article.category),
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
    sentimentStats: objectValue(article.sentiment_stats),
    aiTag: stringArrayValue(article.ai_tag),
    aiRegion: stringArrayValue(article.ai_region),
    aiOrg: stringArrayValue(article.ai_org),
    aiSummary: textValue(article.ai_summary, 400),
    isDuplicate: article.duplicate === true || article.duplicate === 1,
  };
}

async function acquireSyncLock(): Promise<string | null> {
  if (syncRunning) return null;
  syncRunning = true;
  try {
    await connectToDatabase();
    const token = randomUUID();
    try {
      const now = new Date();
      await ExternalNewsCacheMetadata.findOneAndUpdate(
        {
          key: "sync_lock",
          $or: [
            { lockedUntil: { $exists: false } },
            { lockedUntil: { $lte: now } },
          ],
        },
        {
          $set: {
            lockToken: token,
            lockedUntil: new Date(now.getTime() + 300_000),
          },
          $setOnInsert: { value: "" },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      return token;
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === 11000
      ) {
        syncRunning = false;
        return null;
      }
      throw error;
    }
  } catch (error) {
    syncRunning = false;
    throw error;
  }
}

async function releaseSyncLock(token: string): Promise<void> {
  try {
    await connectToDatabase();
    await ExternalNewsCacheMetadata.deleteOne({
      key: "sync_lock",
      lockToken: token,
    });
  } finally {
    syncRunning = false;
  }
}

function effectiveDailyLimit(): number {
  const configured = Number.parseInt(process.env.NEWSDATA_DAILY_LIMIT ?? "", 10);
  const dailyLimit = Number.isInteger(configured) && configured > 0
    ? Math.min(configured, 200)
    : 200;
  return dailyLimit;
}

async function resetQuotaIfNeeded(
  day: string,
): Promise<{ requests: number; limit: number }> {
  const quotaDay = await getMeta("quota_day");
  if (quotaDay !== day) {
    await setMeta("quota_day", day);
    await setMeta("requests_day_count", "0");
  }
  const requests = Number((await getMeta("requests_day_count")) ?? 0);
  const limit = effectiveDailyLimit();
  await setMeta("effective_daily_limit", String(limit));
  return { requests, limit };
}

async function storeArticles(articles: unknown[], fetchedAt: string) {
  await connectToDatabase();

  let insertedCount = 0;
  let duplicateCount = 0;
  let rejectedCount = 0;
  for (const raw of articles) {
    const article = normalizeArticle(raw, fetchedAt);
    if (!article) {
      rejectedCount++;
      continue;
    }

    const existed = await ExternalNewsCacheArticle.exists({
      articleId: article.articleId,
    });
    if (!existed) {
      await ExternalNewsCacheArticle.create({
        ...article,
        fetchedAt: new Date(fetchedAt),
      });
      insertedCount++;
      continue;
    }

    const update: Record<string, unknown> = {
      title: article.title,
      fetchedAt: new Date(fetchedAt),
    };
    if (article.description) update.description = article.description;
    if (article.content) update.content = article.content;
    if (article.keywords.length) update.keywords = article.keywords;
    if (article.creator.length) update.creator = article.creator;
    if (article.language) update.language = article.language;
    if (article.country.length) update.country = article.country;
    if (article.category.length) update.category = article.category;
    if (article.pubDate) update.pubDate = article.pubDate;
    if (article.imageUrl) update.imageUrl = article.imageUrl;
    if (article.videoUrl) update.videoUrl = article.videoUrl;
    if (article.sourceName) update.sourceName = article.sourceName;
    if (article.sourceIcon) update.sourceIcon = article.sourceIcon;
    if (Object.keys(article.sentimentStats).length) {
      update.sentimentStats = article.sentimentStats;
    }
    if (article.aiSummary) update.aiSummary = article.aiSummary;
    await ExternalNewsCacheArticle.updateOne(
      { articleId: article.articleId },
      { $set: update },
    );
    duplicateCount++;
  }

  const maximum = getExternalNewsMaxStorage();
  const retained = await ExternalNewsCacheArticle.countDocuments();
  if (retained > maximum) {
    const excess = retained - maximum;
    const oldest = await ExternalNewsCacheArticle.aggregate([
      {
        $addFields: {
          cacheSortDate: { $ifNull: ["$pubDate", "$fetchedAt"] },
        },
      },
      { $sort: { cacheSortDate: 1, fetchedAt: 1 } },
      { $limit: excess },
      { $project: { _id: 1 } },
    ]);
    await ExternalNewsCacheArticle.deleteMany({
      _id: { $in: oldest.map((article) => article._id) },
    });
  }

  return { insertedCount, duplicateCount, rejectedCount };
}

export async function syncExternalNews(
  mode: "refresh" | "next" = "refresh",
  options: { bypassMinimumInterval?: boolean } = {},
) {
  const lockToken = await acquireSyncLock();
  if (!lockToken) {
    throw new ApiError("External news synchronization is already running.", 409);
  }

  try {
    return await syncExternalNewsWithLock(mode, options);
  } finally {
    await releaseSyncLock(lockToken);
  }
}

async function syncExternalNewsWithLock(
  mode: "refresh" | "next",
  options: { bypassMinimumInterval?: boolean },
) {
  const apiKey = process.env.NEWSDATA_API_KEY?.trim();
  if (!apiKey) {
    await setMeta("last_sync_status", "error");
    await setMeta("last_api_error", "NEWSDATA_API_KEY is not configured.");
    throw new ApiError("NEWSDATA_API_KEY is not configured.", 503);
  }

  const now = new Date();
  const timezone = process.env.EXTERNAL_NEWS_TIMEZONE?.trim() || "Asia/Dhaka";
  const day = timezoneDay(timezone);
  const quota = await resetQuotaIfNeeded(day);
  const lastAttempt = await getMeta("last_attempt_at");
  const interval = Number.parseInt(process.env.NEWSDATA_MIN_FETCH_INTERVAL ?? "", 10);
  const minimumInterval =
    (Number.isInteger(interval) && interval >= 0 ? interval : 300) * 1000;
  if (
    !options.bypassMinimumInterval &&
    lastAttempt &&
    now.getTime() - new Date(lastAttempt).getTime() < minimumInterval
  ) {
    throw new ApiError("Minimum synchronization interval has not elapsed.", 409);
  }
  if (quota.requests >= quota.limit) {
    await setMeta("last_sync_status", "quota-exhausted");
    await setMeta("last_api_error", "Daily API quota exhausted.");
    throw new ApiError("Daily API quota exhausted.", 429);
  }

  const nextAllowed = await getMeta("next_allowed_at");
  if (nextAllowed && new Date(nextAllowed).getTime() > now.getTime()) {
    throw new ApiError("Temporary provider backoff is active.", 429);
  }

  const savedNextPage = await getMeta("provider_next_page");
  const url = new URL("https://newsdata.io/api/1/latest");
  url.searchParams.set("apikey", apiKey);
  url.searchParams.set("language", "bn");
  url.searchParams.set("country", "bd");
  url.searchParams.set("size", String(EXTERNAL_NEWS_BATCH_SIZE));
  if (mode === "next" && savedNextPage) url.searchParams.set("page", savedNextPage);

  await setMeta("last_attempt_at", now.toISOString());
  await setMeta("requests_day_count", String(quota.requests + 1));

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
    const stored = await storeArticles(result.results, fetchedAt);
    const nextPage =
      typeof result.nextPage === "string" && result.nextPage.trim()
        ? result.nextPage.trim()
        : null;
    await setMeta("provider_next_page", nextPage ?? "");
    await setMeta("last_successful_sync", fetchedAt);
    await setMeta("last_sync_status", "success");
    await setMeta("last_api_error", "");
    await setMeta("next_allowed_at", "");
    await setMeta("consecutive_failures", "0");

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
    const failures = Number((await getMeta("consecutive_failures")) ?? 0) + 1;
    const backoffSeconds = Math.min(3600, 300 * 2 ** Math.min(failures - 1, 4));
    await setMeta("consecutive_failures", String(failures));
    await setMeta(
      "next_allowed_at",
      new Date(Date.now() + backoffSeconds * 1000).toISOString(),
    );
    await setMeta("last_sync_status", "error");
    await setMeta("last_api_error", safeMessage);
    console.error("[external-news] Synchronization failed", safeMessage);
    throw new ApiError(safeMessage, 502);
  }
}

export async function fetchScheduledExternalNews() {
  return syncExternalNews("refresh");
}

export async function getExternalNewsProviderStatuses() {
  await connectToDatabase();
  const count = await ExternalNewsCacheArticle.countDocuments();
  const quotaDay = timezoneDay(process.env.EXTERNAL_NEWS_TIMEZONE?.trim() || "Asia/Dhaka");
  const storedDay = await getMeta("quota_day");
  const requestsToday =
    storedDay === quotaDay ? Number((await getMeta("requests_day_count")) ?? 0) : 0;
  const limit = effectiveDailyLimit();
  const configured = Boolean(process.env.NEWSDATA_API_KEY?.trim());
  const [nextPage, lastFetchedAt, lastAttemptAt, lastError] = await Promise.all([
    getMeta("provider_next_page"),
    getMeta("last_successful_sync"),
    getMeta("last_attempt_at"),
    getMeta("last_api_error"),
  ]);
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
      hasMore: Boolean(nextPage),
      lastFetchedAt: lastFetchedAt
        ? new Date(lastFetchedAt)
        : undefined,
      lastAttemptAt: lastAttemptAt
        ? new Date(lastAttemptAt)
        : undefined,
      lastError: lastError || undefined,
      cachedArticleCount: count,
    },
  ];
}

export async function deleteExternalNewsArticle(articleId: string): Promise<void> {
  await connectToDatabase();
  const result = await ExternalNewsCacheArticle.deleteOne({ articleId });
  if (result.deletedCount !== 1) {
    throw new ApiError("External article not found.", 404);
  }
}
