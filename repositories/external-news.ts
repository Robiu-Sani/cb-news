import "server-only";

import { z } from "zod";

import { ApiError } from "@/lib/api-error";
import {
  getExternalNewsDatabase,
  getMeta,
  type ExternalArticleRow,
  getExternalNewsMaxStorage,
} from "@/lib/external-news/sqlite";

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

function jsonArray(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function jsonObject(value: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function toExternalNewsItem(row: ExternalArticleRow): ExternalNewsListItem {
  return {
    ...row,
    keywords: jsonArray(row.keywords),
    creator: jsonArray(row.creator),
    country: jsonArray(row.country),
    category: jsonArray(row.category),
    sentimentStats: jsonObject(row.sentimentStats),
    aiTag: jsonArray(row.aiTag),
    aiRegion: jsonArray(row.aiRegion),
    aiOrg: jsonArray(row.aiOrg),
    isDuplicate: row.isDuplicate === 1,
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

export function listExternalNewsPage(input: unknown = {}) {
  const supplied = listSchema.parse(input);
  const db = getExternalNewsDatabase();
  const conditions: string[] = [];
  const parameters: unknown[] = [];

  if (supplied.search) {
    const term = `%${supplied.search.replace(/[%_]/g, "\\$&")}%`;
    conditions.push(
      `(lower(title) LIKE lower(?) ESCAPE '\\' OR lower(description) LIKE lower(?) ESCAPE '\\' OR lower(sourceName) LIKE lower(?) ESCAPE '\\' OR EXISTS (SELECT 1 FROM json_each(keywords) WHERE lower(json_each.value) LIKE lower(?)))`,
    );
    parameters.push(term, term, term, term);
  }
  if (supplied.category) {
    conditions.push(
      `EXISTS (SELECT 1 FROM json_each(category) WHERE lower(json_each.value) = lower(?))`,
    );
    parameters.push(supplied.category);
  }
  if (supplied.source) {
    conditions.push(`lower(sourceName) = lower(?)`);
    parameters.push(supplied.source);
  }
  if (supplied.country) {
    conditions.push(
      `EXISTS (SELECT 1 FROM json_each(country) WHERE lower(json_each.value) = lower(?))`,
    );
    parameters.push(supplied.country);
  }
  if (supplied.language) {
    conditions.push(`lower(language) = lower(?)`);
    parameters.push(supplied.language);
  }
  if (supplied.keyword) {
    conditions.push(
      `EXISTS (SELECT 1 FROM json_each(keywords) WHERE lower(json_each.value) = lower(?))`,
    );
    parameters.push(supplied.keyword);
  }
  const [from, to] = dateRange(supplied);
  if (from) {
    conditions.push(`pubDate IS NOT NULL AND pubDate >= ?`);
    parameters.push(from);
  }
  if (to) {
    conditions.push(`pubDate IS NOT NULL AND pubDate <= ?`);
    parameters.push(to);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (supplied.page - 1) * supplied.limit;
  const countRow = db.prepare(`SELECT COUNT(*) AS total FROM external_articles ${where}`)
    .get(...parameters) as { total: number };
  const rows = db.prepare(
    `SELECT * FROM external_articles ${where}
     ORDER BY COALESCE(pubDate, fetchedAt) DESC, fetchedAt DESC
     LIMIT ? OFFSET ?`,
  ).all(...parameters, supplied.limit, offset) as ExternalArticleRow[];

  return {
    items: rows.map(toExternalNewsItem),
    page: supplied.page,
    limit: supplied.limit,
    total: countRow.total,
    totalPages: Math.ceil(countRow.total / supplied.limit),
    hasMore: offset + rows.length < countRow.total,
  };
}

export function getExternalNewsArticle(articleId: string) {
  const row = getExternalNewsDatabase()
    .prepare("SELECT * FROM external_articles WHERE articleId = ?")
    .get(articleId) as ExternalArticleRow | undefined;
  if (!row) throw new ApiError("External article not found.", 404);
  return toExternalNewsItem(row);
}

export function listExternalNewsCategories(): string[] {
  const rows = getExternalNewsDatabase()
    .prepare(
      `SELECT DISTINCT lower(trim(json_each.value)) AS value
       FROM external_articles, json_each(external_articles.category)
       WHERE trim(json_each.value) != ''
       ORDER BY value`,
    )
    .all() as Array<{ value: string }>;
  return rows.map((row) => row.value);
}

export function listExternalNewsSources(): string[] {
  const rows = getExternalNewsDatabase()
    .prepare(
      `SELECT DISTINCT trim(sourceName) AS value
       FROM external_articles
       WHERE trim(COALESCE(sourceName, '')) != ''
       ORDER BY value COLLATE NOCASE`,
    )
    .all() as Array<{ value: string }>;
  return rows.map((row) => row.value);
}

export function listExternalNewsKeywords(limit = 16): ExternalNewsKeyword[] {
  const requestedLimit = Number.isFinite(limit) ? Math.trunc(limit) : 16;
  const safeLimit = Math.min(30, Math.max(1, requestedLimit));
  const rows = getExternalNewsDatabase()
    .prepare(
      `SELECT lower(trim(json_each.value)) AS keyword,
              COUNT(DISTINCT external_articles.articleId) AS articleCount
       FROM external_articles, json_each(external_articles.keywords)
       WHERE trim(json_each.value) != ''
         AND length(trim(json_each.value)) <= 100
       GROUP BY lower(trim(json_each.value))
       ORDER BY articleCount DESC, keyword COLLATE NOCASE
       LIMIT ?`,
    )
    .all(safeLimit) as ExternalNewsKeyword[];
  return rows;
}

export function getExternalNewsStats() {
  const db = getExternalNewsDatabase();
  const count = (db.prepare("SELECT COUNT(*) AS total FROM external_articles").get() as { total: number }).total;
  const meta = (key: string) => getMeta(key);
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
    meta("quota_day") === today ? Number(meta("requests_day_count") ?? 0) : 0;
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
    lastSuccessfulSync: meta("last_successful_sync"),
    lastSyncStatus: meta("last_sync_status") ?? "never",
    lastApiError: meta("last_api_error"),
    todaysApiRequests: requestsToday,
    quotaDay: meta("quota_day"),
    dailyRequestLimit,
    remainingApiRequests: Math.max(
      0,
      dailyRequestLimit - requestsToday,
    ),
    nextScheduledSync:
      meta("last_attempt_at") &&
      new Date(meta("last_attempt_at")!).getTime() +
        (Number.parseInt(process.env.NEWSDATA_MIN_FETCH_INTERVAL ?? "", 10) || 300) *
          1000 >
        Date.now()
        ? new Date(
            new Date(meta("last_attempt_at")!).getTime() +
              (Number.parseInt(process.env.NEWSDATA_MIN_FETCH_INTERVAL ?? "", 10) || 300) *
                1000,
          ).toISOString()
        : null,
  };
}
