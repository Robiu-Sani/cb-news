import "server-only";

import { z } from "zod";

import { ApiError } from "@/lib/api-error";
import { getMeta, getExternalNewsMaxStorage } from "@/lib/external-news/database";
import { connectToDatabase } from "@/lib/mongodb";
import { ExternalNewsCacheArticle } from "@/models/external-news-cache-article";
import type { ExternalNewsCacheArticleFields } from "@/models/external-news-cache-article";

export interface ExternalNewsListItem {
  id: string;
  articleId: string;
  title: string;
  slug: string | null;
  link: string;
  description: string | null;
  content: string | null;
  keywords: string[];
  creator: string[];
  language: string | null;
  country: string[];
  category: string[];
  datatype: string | null;
  pubDate: string | null;
  pubDateTZ: string | null;
  fetchedAt: string;
  imageUrl: string | null;
  videoUrl: string | null;
  sourceId: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  sourceIcon: string | null;
  sourcePriority: number | null;
  sentiment: string | null;
  sentimentStats: Record<string, unknown>;
  aiTag: string[];
  aiRegion: string[];
  aiOrg: string[];
  aiSummary: string | null;
  isDuplicate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExternalNewsKeyword {
  keyword: string;
  articleCount: number;
}

function dateToIsoString(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export function toExternalNewsItem(
  row: ExternalNewsCacheArticleFields,
): ExternalNewsListItem {
  return {
    id: row.id,
    articleId: row.articleId,
    title: row.title,
    slug: row.slug,
    link: row.link,
    description: row.description,
    content: row.content,
    keywords: row.keywords,
    creator: row.creator,
    language: row.language,
    country: row.country,
    category: row.category,
    datatype: row.datatype,
    pubDate: dateToIsoString(row.pubDate),
    pubDateTZ: row.pubDateTZ,
    fetchedAt: row.fetchedAt.toISOString(),
    imageUrl: row.imageUrl,
    videoUrl: row.videoUrl,
    sourceId: row.sourceId,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
    sourceIcon: row.sourceIcon,
    sourcePriority: row.sourcePriority,
    sentiment: row.sentiment,
    sentimentStats: row.sentimentStats,
    aiTag: row.aiTag,
    aiRegion: row.aiRegion,
    aiOrg: row.aiOrg,
    aiSummary: row.aiSummary,
    isDuplicate: row.isDuplicate,
    createdAt: row.createdAt?.toISOString() ?? "",
    updatedAt: row.updatedAt?.toISOString() ?? "",
  };
}

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(30),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  source: z.string().trim().max(160).optional(),
  country: z.string().trim().max(100).optional(),
  language: z.string().trim().max(12).optional(),
  keyword: z.string().trim().max(100).optional(),
  date: z.enum(["today", "week", "month"]).optional(),
  from: z.string().trim().max(30).optional(),
  to: z.string().trim().max(30).optional(),
});

function getNewsTimezone(): string {
  const configured = process.env.EXTERNAL_NEWS_TIMEZONE?.trim() || "Asia/Dhaka";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: configured });
    return configured;
  } catch {
    return "Asia/Dhaka";
  }
}

function timezoneDayStart(date: Date, timezone: string): Date {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (parts: Intl.DateTimeFormatPart[], type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  const pseudoUtcMidnight = Date.UTC(
    value(dateParts, "year"),
    value(dateParts, "month") - 1,
    value(dateParts, "day"),
  );
  const noonUtc = pseudoUtcMidnight + 12 * 60 * 60 * 1000;
  const localParts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(noonUtc));
  const localAsUtc = Date.UTC(
    value(localParts, "year"),
    value(localParts, "month") - 1,
    value(localParts, "day"),
    value(localParts, "hour"),
    value(localParts, "minute"),
    value(localParts, "second"),
  );
  return new Date(pseudoUtcMidnight - (localAsUtc - noonUtc));
}

function dateRange(input: z.infer<typeof listSchema>): [string | null, string | null] {
  if (input.from || input.to) return [input.from ?? null, input.to ?? null];
  if (!input.date) return [null, null];
  const now = new Date();
  const to = now.toISOString();
  const days = input.date === "today" ? 1 : input.date === "week" ? 7 : 30;
  const timezone = getNewsTimezone();
  const rangeStart = timezoneDayStart(now, timezone);
  rangeStart.setUTCDate(rangeStart.getUTCDate() - days + 1);
  return [timezoneDayStart(rangeStart, timezone).toISOString(), to];
}

export async function listExternalNewsPage(input: unknown = {}) {
  const supplied = listSchema.parse(input);
  await connectToDatabase();
  const filter: {
    $or?: Array<{
      title?: RegExp;
      description?: RegExp;
      sourceName?: RegExp;
      keywords?: RegExp;
    }>;
    category?: RegExp;
    sourceName?: RegExp;
    country?: RegExp;
    language?: RegExp;
    keywords?: RegExp;
    articleId?: { $in: string[] };
    pubDate?: { $gte?: Date; $lte?: Date; $ne?: null };
  } = {};

  if (supplied.search) {
    const term = new RegExp(supplied.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { title: term },
      { description: term },
      { sourceName: term },
      { keywords: term },
    ];
  }
  if (supplied.category) {
    filter.category = new RegExp(
      `^${supplied.category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i",
    );
  }
  if (supplied.source) {
    filter.sourceName = new RegExp(
      `^${supplied.source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i",
    );
  }
  if (supplied.country) {
    filter.country = new RegExp(
      `^${supplied.country.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i",
    );
  }
  if (supplied.language) {
    filter.language = new RegExp(
      `^${supplied.language.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i",
    );
  }
  if (supplied.keyword) {
    filter.keywords = new RegExp(
      `^${supplied.keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i",
    );
  }
  const [from, to] = dateRange(supplied);
  const fromDate = from ? new Date(from) : undefined;
  const toDate = to ? new Date(to) : undefined;
  if (
    (fromDate && Number.isNaN(fromDate.getTime())) ||
    (toDate && Number.isNaN(toDate.getTime()))
  ) {
    filter.articleId = { $in: [] };
  }
  if (fromDate && !Number.isNaN(fromDate.getTime())) {
    filter.pubDate = { $gte: fromDate, $ne: null };
  }
  if (toDate && !Number.isNaN(toDate.getTime())) {
    filter.pubDate = {
      ...filter.pubDate,
      $lte: toDate,
      $ne: null,
    };
  }

  const offset = (supplied.page - 1) * supplied.limit;
  const [total, rows] = await Promise.all([
    ExternalNewsCacheArticle.countDocuments(filter),
    ExternalNewsCacheArticle.aggregate<ExternalNewsCacheArticleFields>([
      { $match: filter },
      {
        $addFields: {
          cacheSortDate: { $ifNull: ["$pubDate", "$fetchedAt"] },
        },
      },
      { $sort: { cacheSortDate: -1, fetchedAt: -1 } },
      { $skip: offset },
      { $limit: supplied.limit },
      { $project: { _id: 0, cacheSortDate: 0, __v: 0 } },
    ]),
  ]);

  return {
    items: rows.map(toExternalNewsItem),
    page: supplied.page,
    limit: supplied.limit,
    total,
    totalPages: Math.ceil(total / supplied.limit),
    hasMore: offset + rows.length < total,
  };
}

export async function getExternalNewsArticle(articleId: string) {
  await connectToDatabase();
  const row = await ExternalNewsCacheArticle.findOne({ articleId }).lean();
  if (!row) throw new ApiError("External article not found.", 404);
  return toExternalNewsItem(row);
}

export async function listExternalNewsCategories(): Promise<string[]> {
  await connectToDatabase();
  const rows = await ExternalNewsCacheArticle.aggregate<{ value: string }>([
    { $unwind: "$category" },
    {
      $set: {
        value: { $toLower: { $trim: { input: "$category" } } },
      },
    },
    { $match: { value: { $ne: "" } } },
    { $group: { _id: "$value" } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, value: "$_id" } },
  ]);
  return rows.map((row) => row.value);
}

export async function listExternalNewsSources(): Promise<string[]> {
  await connectToDatabase();
  const rows = await ExternalNewsCacheArticle.aggregate<{ value: string }>([
    { $match: { sourceName: { $type: "string", $ne: "" } } },
    { $set: { value: { $trim: { input: "$sourceName" } } } },
    { $match: { value: { $ne: "" } } },
    { $group: { _id: "$value" } },
    { $project: { _id: 0, value: "$_id" } },
  ]);
  return rows
    .map((row) => row.value)
    .sort((left, right) => left.localeCompare(right, undefined, { sensitivity: "base" }));
}

export async function listExternalNewsKeywords(
  limit = 16,
): Promise<ExternalNewsKeyword[]> {
  const requestedLimit = Number.isFinite(limit) ? Math.trunc(limit) : 16;
  const safeLimit = Math.min(30, Math.max(1, requestedLimit));
  await connectToDatabase();
  return ExternalNewsCacheArticle.aggregate<ExternalNewsKeyword>([
    { $unwind: "$keywords" },
    {
      $set: {
        keyword: { $toLower: { $trim: { input: "$keywords" } } },
      },
    },
    {
      $match: {
        keyword: { $ne: "" },
        $expr: { $lte: [{ $strLenCP: "$keyword" }, 100] },
      },
    },
    {
      $group: {
        _id: "$keyword",
        articleIds: { $addToSet: "$articleId" },
      },
    },
    {
      $project: {
        _id: 0,
        keyword: "$_id",
        articleCount: { $size: "$articleIds" },
      },
    },
    { $sort: { articleCount: -1, keyword: 1 } },
    { $limit: safeLimit },
  ]);
}

export async function getExternalNewsStats() {
  await connectToDatabase();
  const count = await ExternalNewsCacheArticle.countDocuments();
  const [
    quotaDay,
    requestCount,
    lastSuccessfulSync,
    lastSyncStatus,
    lastApiError,
    lastAttemptAt,
  ] = await Promise.all([
    getMeta("quota_day"),
    getMeta("requests_day_count"),
    getMeta("last_successful_sync"),
    getMeta("last_sync_status"),
    getMeta("last_api_error"),
    getMeta("last_attempt_at"),
  ]);
  const maximum = getExternalNewsMaxStorage();
  const timezone = getNewsTimezone();
  const todayParts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const today = `${todayParts.find((part) => part.type === "year")?.value}-${todayParts.find((part) => part.type === "month")?.value}-${todayParts.find((part) => part.type === "day")?.value}`;
  const requestsToday =
    quotaDay === today ? Number(requestCount ?? 0) : 0;
  const configuredLimit = Number.parseInt(process.env.NEWSDATA_DAILY_LIMIT ?? "", 10);
  const dailyRequestLimit =
    Number.isInteger(configuredLimit) && configuredLimit > 0
      ? Math.min(configuredLimit, 200)
      : 200;
  return {
    totalStored: count,
    maximumStorage: maximum,
    remainingStorage: Math.max(0, maximum - count),
    storageUsagePercentage: maximum > 0 ? Math.min(100, (count / maximum) * 100) : 0,
    lastSuccessfulSync,
    lastSyncStatus: lastSyncStatus ?? "never",
    lastApiError,
    todaysApiRequests: requestsToday,
    quotaDay,
    dailyRequestLimit,
    remainingApiRequests: Math.max(
      0,
      dailyRequestLimit - requestsToday,
    ),
    nextScheduledSync:
      lastAttemptAt &&
      new Date(lastAttemptAt).getTime() +
        (Number.parseInt(process.env.NEWSDATA_MIN_FETCH_INTERVAL ?? "", 10) || 300) *
          1000 >
        Date.now()
        ? new Date(
            new Date(lastAttemptAt).getTime() +
              (Number.parseInt(process.env.NEWSDATA_MIN_FETCH_INTERVAL ?? "", 10) || 300) *
                1000,
          ).toISOString()
        : null,
  };
}
