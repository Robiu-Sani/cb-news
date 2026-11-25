import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";

import { ApiError } from "@/lib/api-error";
import { getServerEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { getExternalNewsExpiry } from "@/lib/external-news/cache";
import { reserveProviderQuota } from "@/lib/external-news/quota";
import type { ExternalNewsProviderKey } from "@/models/external-news-article";
import { ExternalNewsArticle } from "@/models/external-news-article";
import { ApiUsage } from "@/models/api-usage";
import { ExternalNewsProvider } from "@/models/external-news-provider";
import { getNewsProvider, newsProviders } from "@/lib/external-news/providers";
import type {
  ProviderStateSnapshot,
  ProviderStatus,
} from "@/lib/external-news/types";

export const EXTERNAL_NEWS_BATCH_SIZE = 10;
const LOCK_DURATION_MS = 300_000;
const MAX_SEEN_CURSORS = 2_000;
const CRON_MIN_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface ExternalNewsProviderStatus extends ProviderStatus {
  cachedArticleCount: number;
  cacheExpiresAt?: Date;
}

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function utcDayStart(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function defaultCacheTtlDays(): number {
  return getServerEnv().NEWS_CACHE_TTL_DAYS ?? 5;
}

function defaultProviderEnabled(key: ExternalNewsProviderKey): boolean {
  return key === "google-news" || getNewsProvider(key).isConfigured();
}

async function ensureProviderState(key: ExternalNewsProviderKey) {
  await connectToDatabase();
  const provider = getNewsProvider(key);
  try {
    const state = await ExternalNewsProvider.findOneAndUpdate(
      { key },
      {
        $setOnInsert: {
          key,
          enabled: defaultProviderEnabled(key),
          dailyQuota: provider.defaultDailyQuota,
          cacheTtlDays: defaultCacheTtlDays(),
          nextPage: null,
          hasMore: true,
          seenCursors: [],
          quotaDay: "",
          requestsToday: 0,
          creditsUsedToday: 0,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    )
      .lean()
      .exec();
    if (!state) throw new Error(`Unable to initialize ${provider.name} state.`);
    return state;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      const state = await ExternalNewsProvider.findOne({ key }).lean().exec();
      if (state) return state;
    }
    throw error;
  }
}

function toStateSnapshot(
  state: Awaited<ReturnType<typeof ensureProviderState>>,
): ProviderStateSnapshot {
  const today = utcDay(new Date());
  return {
    key: state.key,
    enabled: state.enabled,
    dailyQuota: state.dailyQuota,
    cacheTtlDays: state.cacheTtlDays,
    nextPage: state.nextPage,
    hasMore: state.hasMore,
    requestsToday: state.quotaDay === today ? state.requestsToday : 0,
    creditsUsedToday:
      state.quotaDay === today ? state.creditsUsedToday : 0,
    lastFetchedAt: state.lastFetchedAt,
    lastAttemptAt: state.lastAttemptAt,
    lastError: state.lastError,
  };
}

export async function getExternalNewsProviderStatuses(): Promise<
  ExternalNewsProviderStatus[]
> {
  const states = await Promise.all(
    newsProviders.map((provider) => ensureProviderState(provider.key)),
  );
  const now = new Date();
  const statuses = await Promise.all(
    states.map(async (state) => {
      const [cachedArticleCount, oldestExpiry] = await Promise.all([
        ExternalNewsArticle.countDocuments({
          provider: state.key,
          expiresAt: { $gt: now },
        }),
        ExternalNewsArticle.findOne({
          provider: state.key,
          expiresAt: { $gt: now },
        })
          .select("expiresAt")
          .sort({ expiresAt: 1 })
          .lean()
          .exec(),
      ]);
      return {
        ...getNewsProvider(state.key).getStatus(toStateSnapshot(state)),
        cachedArticleCount,
        cacheExpiresAt: oldestExpiry?.expiresAt,
      };
    }),
  );
  return statuses;
}

function makeErrorMessage(error: unknown, key: ExternalNewsProviderKey): string {
  const message =
    error instanceof Error ? error.message : "The provider request failed.";
  const apiKey = key === "newsdata" ? getServerEnv().NEWSDATA_API_KEY : undefined;
  return (apiKey ? message.replaceAll(apiKey, "[redacted]") : message).slice(
    0,
    1000,
  );
}

async function releaseProviderLock(
  key: ExternalNewsProviderKey,
  lockToken: string,
  error?: string,
): Promise<void> {
  await ExternalNewsProvider.updateOne(
    { key, lockToken },
    {
      $set: { lockedUntil: new Date(0), ...(error ? { lastError: error } : {}) },
      $unset: { lockToken: 1 },
    },
  ).exec();
}

async function recordApiUsage(
  key: ExternalNewsProviderKey,
  periodStart: Date,
  outcome: "success" | "failure",
  reservedCredits: number,
  actualCredits = reservedCredits,
): Promise<void> {
  const increments =
    outcome === "success"
      ? { successes: 1, credits: actualCredits - reservedCredits }
      : { failures: 1 };
  await ApiUsage.updateOne(
    { provider: key, endpoint: "fetch", periodStart },
    {
      $setOnInsert: { provider: key, endpoint: "fetch", periodStart },
      $inc: increments,
      $set: { lastRequestedAt: new Date() },
    },
    { upsert: true },
  ).exec();
}

async function storeArticles(
  key: ExternalNewsProviderKey,
  articles: unknown[],
  fetchedAt: Date,
  cacheTtlDays: number,
): Promise<{ insertedCount: number; duplicateCount: number; rejectedCount: number }> {
  const provider = getNewsProvider(key);
  const expiresAt = getExternalNewsExpiry(fetchedAt, cacheTtlDays);
  let insertedCount = 0;
  let duplicateCount = 0;
  let rejectedCount = 0;

  for (const rawArticle of articles) {
    const article = provider.normalizeArticle(rawArticle);
    if (!article) {
      rejectedCount += 1;
      continue;
    }

    try {
      const result = await ExternalNewsArticle.updateOne(
        { normalizedUrlHash: article.normalizedUrlHash },
        {
          $setOnInsert: {
            provider: key,
            providerArticleId: article.articleId,
            normalizedUrlHash: article.normalizedUrlHash,
            originalUrl: article.originalUrl,
            title: article.title,
            summary: article.summary,
            sourceName: article.sourceName,
            language: article.language,
            categories: article.categories,
            publishedAt: article.publishedAt,
            fetchedAt,
            expiresAt,
          },
        },
        { upsert: true },
      ).exec();
      if (result.upsertedCount) insertedCount += 1;
      else duplicateCount += 1;
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        duplicateCount += 1;
        continue;
      }
      throw error;
    }
  }
  return { insertedCount, duplicateCount, rejectedCount };
}

export async function fetchExternalNewsBatch(
  key: ExternalNewsProviderKey,
  mode: "next" | "refresh" = "next",
) {
  const initialState = await ensureProviderState(key);
  const provider = getNewsProvider(key);
  if (!initialState.enabled) {
    throw new ApiError(`${provider.name} is disabled.`, 409);
  }
  if (!provider.isConfigured()) {
    throw new ApiError(`${provider.name} is not configured.`, 409);
  }
  if (mode === "next" && !initialState.hasMore) {
    throw new ApiError(`${provider.name} has no more pages to fetch.`, 409);
  }

  const lockToken = randomUUID();
  const now = new Date();
  const state = await ExternalNewsProvider.findOneAndUpdate(
    {
      key,
      enabled: true,
      $or: [{ lockedUntil: { $exists: false } }, { lockedUntil: { $lte: now } }],
    },
    {
      $set: {
        lockToken,
        lockedUntil: new Date(now.getTime() + LOCK_DURATION_MS),
      },
    },
    { new: true },
  )
    .select("+lockToken")
    .lean()
    .exec();

  if (!state) {
    throw new ApiError(`${provider.name} is already being fetched.`, 409);
  }
  if (mode === "next" && !state.hasMore) {
    await releaseProviderLock(key, lockToken);
    throw new ApiError(`${provider.name} has no more pages to fetch.`, 409);
  }

  const today = utcDay(now);
  const isSameQuotaDay = state.quotaDay === today;
  const requestsToday = isSameQuotaDay ? state.requestsToday : 0;
  const creditsUsedToday = isSameQuotaDay ? state.creditsUsedToday : 0;
  const quotaReservation = reserveProviderQuota(
    provider,
    state.dailyQuota,
    requestsToday,
    creditsUsedToday,
    EXTERNAL_NEWS_BATCH_SIZE,
  );
  if (!quotaReservation.allowed) {
    await releaseProviderLock(key, lockToken);
    throw new ApiError(
      `${provider.name} daily quota is exhausted or below the 10-article batch size.`,
      409,
    );
  }

  const reservedCredits = quotaReservation.creditsReserved;
  const currentCursor = mode === "refresh" ? null : state.nextPage;
  const previousCursors = mode === "refresh" ? [] : state.seenCursors;

  if (currentCursor && previousCursors.includes(currentCursor)) {
    await ExternalNewsProvider.updateOne(
      { key, lockToken },
      {
        $set: {
          hasMore: false,
          nextPage: null,
          lastError: "Repeated pagination cursor detected; fetching stopped.",
        },
      },
    ).exec();
    await releaseProviderLock(key, lockToken);
    throw new ApiError(
      `${provider.name} pagination stopped after a repeated cursor.`,
      409,
    );
  }
  if (
    previousCursors.length >= MAX_SEEN_CURSORS &&
    mode !== "refresh"
  ) {
    await ExternalNewsProvider.updateOne(
      { key, lockToken },
      {
        $set: {
          hasMore: false,
          nextPage: null,
          lastError: "Pagination safety limit reached; fetching stopped.",
        },
      },
    ).exec();
    await releaseProviderLock(key, lockToken);
    throw new ApiError(
      `${provider.name} pagination safety limit reached.`,
      409,
    );
  }

  await ExternalNewsProvider.updateOne(
    { key, lockToken },
    {
      $set: {
        quotaDay: today,
        requestsToday: quotaReservation.requestsToday,
        creditsUsedToday: quotaReservation.creditsUsedToday,
        lastAttemptAt: now,
      },
    },
  ).exec();

  const periodStart = utcDayStart(now);
  try {
    await ApiUsage.updateOne(
      { provider: key, endpoint: "fetch", periodStart },
      {
        $setOnInsert: { provider: key, endpoint: "fetch", periodStart },
        $inc: { requests: 1, credits: reservedCredits },
        $set: { lastRequestedAt: now },
      },
      { upsert: true },
    ).exec();

    const result = await provider.fetchNews(
      currentCursor,
      EXTERNAL_NEWS_BATCH_SIZE,
    );
    const nextPage = provider.getNextPage(result);
    const repeatedNextPage =
      nextPage !== null &&
      (nextPage === currentCursor || previousCursors.includes(nextPage));
    const fetchedAt = new Date();
    const stored = await storeArticles(
      key,
      result.articles,
      fetchedAt,
      state.cacheTtlDays,
    );

    const seenCursors = [
      ...previousCursors,
      ...(currentCursor ? [currentCursor] : []),
    ].slice(-MAX_SEEN_CURSORS);
    const stateUpdate = await ExternalNewsProvider.updateOne(
      { key, lockToken },
      {
        $set: {
          nextPage: repeatedNextPage ? null : nextPage,
          hasMore: !repeatedNextPage && nextPage !== null,
          seenCursors,
          lastFetchedAt: fetchedAt,
          lockedUntil: new Date(0),
          ...(repeatedNextPage
            ? {
                lastError:
                  "Repeated pagination cursor detected; fetching stopped.",
              }
            : {}),
        },
        $unset: {
          lockToken: 1,
          ...(repeatedNextPage ? {} : { lastError: 1 }),
        },
      },
    ).exec();
    if (stateUpdate.matchedCount !== 1) {
      throw new Error(`${provider.name} fetch lock expired before completion.`);
    }

    const actualCredits =
      provider.defaultDailyQuota === null
        ? 0
        : result.articles.length;
    if (actualCredits < reservedCredits) {
      await ExternalNewsProvider.updateOne(
        { key, quotaDay: today },
        { $inc: { creditsUsedToday: actualCredits - reservedCredits } },
      ).exec();
    }
    await recordApiUsage(
      key,
      periodStart,
      "success",
      reservedCredits,
      actualCredits,
    ).catch((usageError: unknown) => {
      console.error("[external-news] Unable to record successful provider usage", {
        provider: key,
        error: usageError,
      });
    });

    return {
      provider: key,
      fetchedCount: result.articles.length,
      ...stored,
      nextPage: repeatedNextPage ? null : nextPage,
      hasMore: !repeatedNextPage && nextPage !== null,
      warning: repeatedNextPage
        ? "Repeated pagination cursor detected; fetching stopped."
        : undefined,
    };
  } catch (error) {
    const message = makeErrorMessage(error, key);
    await ExternalNewsProvider.updateOne(
      { key, lockToken },
      { $set: { lastError: message } },
    ).exec();
    await recordApiUsage(key, periodStart, "failure", reservedCredits).catch(
      (usageError: unknown) => {
        console.error("[external-news] Unable to record failed provider usage", {
          provider: key,
          error: usageError,
        });
      },
    );
    await releaseProviderLock(key, lockToken, message);
    console.error("[external-news] Provider fetch failed", {
      provider: key,
      error: message,
    });
    throw new Error(message);
  }
}

export async function fetchExternalNewsOnCacheMiss(
  key: ExternalNewsProviderKey,
) {
  const state = await ensureProviderState(key);
  const provider = getNewsProvider(key);
  if (!state.enabled || !provider.isConfigured()) return null;

  const now = new Date();
  if (
    state.lastAttemptAt &&
    now.getTime() - state.lastAttemptAt.getTime() < CRON_MIN_INTERVAL_MS
  ) {
    return null;
  }
  const sameQuotaDay = state.quotaDay === utcDay(now);
  const quotaReservation = reserveProviderQuota(
    provider,
    state.dailyQuota,
    sameQuotaDay ? state.requestsToday : 0,
    sameQuotaDay ? state.creditsUsedToday : 0,
    EXTERNAL_NEWS_BATCH_SIZE,
  );
  if (!quotaReservation.allowed) return null;

  try {
    return await fetchExternalNewsBatch(
      key,
      state.hasMore ? "next" : "refresh",
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return null;
    return {
      provider: key,
      error: makeErrorMessage(error, key),
    };
  }
}

const providerSettingsSchema = z.object({
  enabled: z.boolean(),
  dailyQuota: z.number().int().min(1).max(200).nullable(),
  cacheTtlDays: z.number().int().min(3).max(7),
});

export async function updateExternalNewsProviderSettings(
  key: ExternalNewsProviderKey,
  input: unknown,
) {
  const provider = getNewsProvider(key);
  const settings = providerSettingsSchema.parse(input);
  if (provider.defaultDailyQuota === null && settings.dailyQuota !== null) {
    throw new Error(`${provider.name} does not use a daily credit quota.`);
  }
  if (provider.defaultDailyQuota !== null && settings.dailyQuota === null) {
    throw new Error(`${provider.name} requires a daily quota.`);
  }

  await ensureProviderState(key);
  await ExternalNewsProvider.updateOne(
    { key },
    {
      $set: {
        enabled: settings.enabled,
        dailyQuota: settings.dailyQuota,
        cacheTtlDays: settings.cacheTtlDays,
      },
    },
  ).exec();
}

export async function clearExpiredExternalNewsCache(
  key?: ExternalNewsProviderKey,
) {
  await connectToDatabase();
  const result = await ExternalNewsArticle.deleteMany({
    expiresAt: { $lte: new Date() },
    ...(key ? { provider: key } : {}),
  }).exec();
  return { deletedCount: result.deletedCount };
}

export async function fetchScheduledExternalNews() {
  const statuses = await getExternalNewsProviderStatuses();
  const now = Date.now();
  const results: Array<
    | { provider: ExternalNewsProviderKey; skipped: string }
    | Awaited<ReturnType<typeof fetchExternalNewsBatch>>
    | { provider: ExternalNewsProviderKey; error: string }
  > = [];

  for (const status of statuses) {
    if (!status.enabled || !status.isConfigured) {
      results.push({ provider: status.key, skipped: "Provider unavailable." });
      continue;
    }
    if (
      status.lastAttemptAt &&
      now - status.lastAttemptAt.getTime() < CRON_MIN_INTERVAL_MS
    ) {
      results.push({ provider: status.key, skipped: "Fetch interval not elapsed." });
      continue;
    }
    if (status.remainingCredits !== null && status.remainingCredits < EXTERNAL_NEWS_BATCH_SIZE) {
      results.push({ provider: status.key, skipped: "Daily quota exhausted." });
      continue;
    }

    try {
      results.push(
        await fetchExternalNewsBatch(
          status.key,
          status.hasMore ? "next" : "refresh",
        ),
      );
    } catch (error) {
      results.push({
        provider: status.key,
        error: makeErrorMessage(error, status.key),
      });
    }
  }
  return results;
}
