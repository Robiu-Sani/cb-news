import "server-only";

import { randomUUID } from "node:crypto";

import { connectToDatabase } from "@/lib/mongodb";
import { sendPushNotification } from "@/lib/push-notifications";
import { getSportsProvider } from "@/lib/sports/providers";
import {
  hasSportsDailyQuota,
  sportsProviderQuota,
  sportsRequestWaitMs,
} from "@/lib/sports/quota";
import { isSportsEventCurrentlyLive } from "@/lib/sports/status";
import { SportsMatch } from "@/models/sports-match";
import { SportsMatchSnapshot } from "@/models/sports-match-snapshot";
import { SportsProviderState } from "@/models/sports-provider-state";

const providerKey = "thesportsdb" as const;
const dailyRequestLimit = sportsProviderQuota.dailyRequests;
const syncLockDurationMs = 5 * 60 * 1000;

function wait(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function scheduleDates(now: Date): string[] {
  return [-1, 0, 1].map((offset) => {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + offset);
    return utcDay(date);
  });
}

export async function getSportsProviderStatus() {
  await connectToDatabase();
  const [state, cachedMatches] = await Promise.all([
    SportsProviderState.findOneAndUpdate(
      { key: providerKey },
      {
        $setOnInsert: {
          key: providerKey,
          enabled: true,
          syncIntervalMinutes: 15,
          requestsToday: 0,
          requestsInWindow: 0,
          quotaDay: utcDay(new Date()),
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    )
      .select("-lockToken")
      .lean()
      .exec(),
    SportsMatch.countDocuments({
      provider: providerKey,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }).exec(),
  ]);
  if (!state) throw new Error("Unable to load sports provider status.");
  const today = utcDay(new Date());
  const requestsToday = state.quotaDay === today ? state.requestsToday : 0;
  return {
    provider: providerKey,
    providerName: "TheSportsDB Free API",
    enabled: state.enabled,
    dailyRequestLimit,
    requestsToday,
    estimatedRemaining: Math.max(0, dailyRequestLimit - requestsToday),
    lastAttemptAt: state.lastAttemptAt ?? null,
    lastFetchedAt: state.lastFetchedAt ?? null,
    lastError: state.lastError ?? null,
    cachedMatchCount: cachedMatches,
    cacheExpiresAfter: "7 days",
    syncIntervalMinutes: state.syncIntervalMinutes,
    lockedUntil: state.lockedUntil ?? null,
  };
}

export async function updateSportsProviderSettings(input: {
  enabled?: boolean;
  syncIntervalMinutes?: number;
}) {
  if (
    input.syncIntervalMinutes !== undefined &&
    (!Number.isInteger(input.syncIntervalMinutes) ||
      input.syncIntervalMinutes < 15 ||
      input.syncIntervalMinutes > 240)
  ) {
    throw new Error("Sync interval must be between 15 and 240 minutes.");
  }
  await connectToDatabase();
  const state = await SportsProviderState.findOneAndUpdate(
    { key: providerKey },
    {
      $set: {
        ...input,
        key: providerKey,
      },
      $setOnInsert: {
        requestsToday: 0,
        requestsInWindow: 0,
        quotaDay: utcDay(new Date()),
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  )
    .select("-lockToken")
    .lean()
    .exec();
  if (!state) throw new Error("Unable to save sports provider settings.");
  return state;
}

export async function syncSportsMatches(options: { force?: boolean } = {}) {
  await connectToDatabase();
  const now = new Date();
  const today = utcDay(now);
  const lockToken = randomUUID();
  const state = await SportsProviderState.findOneAndUpdate(
    { key: providerKey },
    {
      $setOnInsert: {
        key: providerKey,
        enabled: true,
        syncIntervalMinutes: 15,
        requestsToday: 0,
        requestsInWindow: 0,
        quotaDay: today,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  )
    .select("-lockToken")
    .lean()
    .exec();
  if (!state) throw new Error("Unable to load sports provider settings.");
  if (!state.enabled) return { status: "disabled" as const, requests: 0, events: 0 };
  if (
    !hasSportsDailyQuota(
      state.quotaDay === today ? state.requestsToday : 0,
    )
  ) {
    return { status: "quota-exhausted" as const, requests: 0, events: 0 };
  }
  if (
    !options.force &&
    state.lastFetchedAt &&
    now.getTime() - new Date(state.lastFetchedAt).getTime() <
      state.syncIntervalMinutes * 60 * 1000
  ) {
    return { status: "recently-synced" as const, requests: 0, events: 0 };
  }

  const locked = await SportsProviderState.findOneAndUpdate(
    {
      key: providerKey,
      enabled: true,
      $or: [
        { lockedUntil: { $exists: false } },
        { lockedUntil: null },
        { lockedUntil: { $lte: now } },
      ],
    },
    {
      $set: {
        lockToken,
        lockedUntil: new Date(now.getTime() + syncLockDurationMs),
      },
    },
    { returnDocument: "after" },
  )
    .select("+lockToken")
    .lean()
    .exec();
  if (!locked) return { status: "already-running" as const, requests: 0, events: 0 };

  let requests = 0;
  let events = 0;
  let quotaDay = state.quotaDay;
  let windowStartedAt = state.requestWindowStartedAt
    ? new Date(state.requestWindowStartedAt)
    : null;
  let requestsInWindow = state.requestsInWindow;
  const liveTransitions: string[] = [];
  try {
    const provider = getSportsProvider(providerKey);
    const dates = scheduleDates(now);
    const sports = ["Soccer", "Cricket", "Tennis", undefined] as const;

    for (const date of dates) {
      for (const sport of sports) {
        let requestTime = new Date();
        const delayMs = sportsRequestWaitMs({
          requestsInWindow,
          windowStartedAt,
          now: requestTime,
        });
        if (delayMs) {
          await wait(delayMs);
          requestTime = new Date();
          windowStartedAt = null;
          requestsInWindow = 0;
        }
        const requestDay = utcDay(requestTime);
        const resetDailyQuota = quotaDay !== requestDay;
        const resetRequestWindow =
          !windowStartedAt ||
          requestTime.getTime() - windowStartedAt.getTime() >=
            sportsProviderQuota.requestWindowMs;
        const quotaState = await SportsProviderState.findOneAndUpdate(
          {
            key: providerKey,
            lockToken,
            ...(resetDailyQuota
              ? {}
              : { requestsToday: { $lt: dailyRequestLimit } }),
            ...(resetRequestWindow
              ? {}
              : {
                  requestsInWindow: {
                    $lt: sportsProviderQuota.perMinuteRequests,
                  },
                }),
          },
          {
            $set: {
              quotaDay: requestDay,
              ...(resetDailyQuota ? { requestsToday: 1 } : {}),
              ...(resetRequestWindow
                ? {
                    requestsInWindow: 1,
                    requestWindowStartedAt: requestTime,
                  }
                : {}),
            },
            ...(!resetDailyQuota ? { $inc: { requestsToday: 1 } } : {}),
            ...(!resetRequestWindow
              ? { $inc: { requestsInWindow: 1 } }
              : {}),
          },
          { returnDocument: "after" },
        )
          .lean()
          .exec();
        if (!quotaState) {
          throw new Error("TheSportsDB request budget was exhausted.");
        }
        quotaDay = quotaState.quotaDay;
        windowStartedAt = quotaState.requestWindowStartedAt
          ? new Date(quotaState.requestWindowStartedAt)
          : requestTime;
        requestsInWindow = quotaState.requestsInWindow;

        requests += 1;
        const found = await provider.fetchSchedule(date, sport);
        const fetchedAt = new Date();
        const expiresAt = new Date(fetchedAt.getTime() + 7 * 24 * 60 * 60 * 1000);
        if (found.length) {
          const previousLiveEvents = await SportsMatch.find({
            provider: providerKey,
            providerEventId: {
              $in: found.map((event) => event.providerEventId),
            },
            isLiveFromSource: true,
          })
            .select("providerEventId")
            .lean()
            .exec();
          const alreadyLive = new Set(
            previousLiveEvents.map((event) => event.providerEventId),
          );
          for (const event of found) {
            if (
              event.isLiveFromSource &&
              !alreadyLive.has(event.providerEventId) &&
              liveTransitions.length < 5
            ) {
              liveTransitions.push(`${event.homeTeam} vs ${event.awayTeam}`);
            }
          }
          await SportsMatch.bulkWrite(
            found.map((event) => ({
              updateOne: {
                filter: {
                  provider: providerKey,
                  providerEventId: event.providerEventId,
                },
                update: {
                  $set: {
                    ...event,
                    provider: providerKey,
                    sourceName: provider.name,
                    sourceUrl: "https://www.thesportsdb.com/",
                    fetchedAt,
                    expiresAt,
                  },
                },
                upsert: true,
              },
            })),
            { ordered: false },
          );
          await SportsMatchSnapshot.insertMany(
            found.map((event) => ({
              provider: providerKey,
              providerEventId: event.providerEventId,
              sport: event.sport,
              homeScore: event.homeScore,
              awayScore: event.awayScore,
              sourceStatus: event.sourceStatus,
              isLiveFromSource: event.isLiveFromSource,
              startsAt: event.startsAt,
              sourceName: provider.name,
              capturedAt: fetchedAt,
            })),
          );
          events += found.length;
        }
      }
    }

    await SportsProviderState.updateOne(
      { key: providerKey, lockToken },
      {
        $set: { lastAttemptAt: new Date(), lastFetchedAt: new Date() },
        $unset: { lastError: 1 },
      },
    ).exec();
    if (liveTransitions.length) {
      try {
        await sendPushNotification("sports-alerts", {
          title: "Live sports update",
          body: `${liveTransitions.join("; ")} ${liveTransitions.length === 1 ? "is" : "are"} live.`,
          href: "/sports",
        });
      } catch (pushError) {
        console.error("[sports] Live-match push notification failed", pushError);
      }
    }
    return { status: "fetched" as const, requests, events };
  } catch (error) {
    await SportsProviderState.updateOne(
      { key: providerKey, lockToken },
      {
        $set: {
          lastAttemptAt: new Date(),
          lastError:
            error instanceof Error ? error.message.slice(0, 1000) : "Unknown error",
        },
      },
    ).exec();
    throw error;
  } finally {
    await SportsProviderState.updateOne(
      { key: providerKey, lockToken },
      { $unset: { lockToken: 1, lockedUntil: 1 } },
    ).exec();
  }
}

export async function getPublicSportsMatches(now = new Date()) {
  await connectToDatabase();
  const items = await SportsMatch.find({
    startsAt: { $gte: new Date(now.getTime() - 36 * 60 * 60 * 1000) },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  })
    .select(
      "provider providerEventId sport eventName league season round homeTeam awayTeam homeScore awayScore sourceStatus isLiveFromSource startsAt venue country sourceName sourceUrl fetchedAt",
    )
    .sort({ startsAt: 1, _id: 1 })
    .limit(100)
    .lean()
    .exec();

  return items.map((item) => ({
    ...item,
    liveNow: isSportsEventCurrentlyLive({
      provider: item.provider,
      isLiveFromSource: item.isLiveFromSource,
      fetchedAt: item.fetchedAt,
      now,
    }),
    dataStatus: item.provider === "manual" ? "manual" : "cached",
  }));
}

export async function clearExpiredSportsCache() {
  await connectToDatabase();
  return SportsMatch.deleteMany({
    provider: providerKey,
    expiresAt: { $lte: new Date() },
  }).exec();
}
