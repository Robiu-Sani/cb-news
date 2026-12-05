import "server-only";

import { randomUUID } from "node:crypto";
import { Types } from "mongoose";

import { getServerEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { sendPushNotification } from "@/lib/push-notifications";
import {
  fetchYouTubeChannelFeed,
  fetchYouTubeVideoDetails,
  isYouTubeVideoId,
} from "@/lib/youtube/providers/youtube";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeSyncState } from "@/models/youtube-sync-state";
import { YouTubeVideo } from "@/models/youtube-video";

const dailyApiRequestLimit = 9_000;
const syncLockDurationMs = 10 * 60 * 1000;
const metadataRefreshAgeMs = 25 * 24 * 60 * 60 * 1000;
const metadataMaximumAgeMs = 30 * 24 * 60 * 60 * 1000;

class YouTubeSyncLockLostError extends Error {
  constructor() {
    super("YouTube synchronization lock expired or was replaced.");
    this.name = "YouTubeSyncLockLostError";
  }
}

export interface YouTubeSyncResult {
  status: "synced" | "skipped" | "locked" | "disabled";
  channelCount: number;
  videoCount: number;
  newVideoCount: number;
  apiRequests: number;
  error?: string;
}

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 1000) : "Unknown synchronization error.";
}

async function acquireSyncLock(token: string): Promise<boolean> {
  const now = new Date();
  await YouTubeSyncState.updateOne(
    { key: "youtube" },
    {
      $setOnInsert: {
        key: "youtube",
        enabled: true,
        syncIntervalMinutes: 60,
        apiRequestsToday: 0,
        quotaDay: utcDay(now),
      },
    },
    { upsert: true },
  ).exec();

  const state = await YouTubeSyncState.findOneAndUpdate(
    {
      key: "youtube",
      $or: [
        { lockedUntil: { $exists: false } },
        { lockedUntil: null },
        { lockedUntil: { $lte: now } },
      ],
    },
    {
      $set: {
        lockToken: token,
        lockedUntil: new Date(now.getTime() + syncLockDurationMs),
        lastAttemptAt: now,
      },
    },
    { returnDocument: "after" },
  ).exec();
  return state !== null;
}

async function reserveApiRequest(token: string): Promise<boolean> {
  const today = utcDay(new Date());
  const current = await YouTubeSyncState.findOne({ key: "youtube" })
    .select("quotaDay apiRequestsToday")
    .lean()
    .exec();
  if (
    current &&
    !isYouTubeApiQuotaAvailable(
      current.apiRequestsToday,
      current.quotaDay,
    )
  ) {
    return false;
  }
  const rolledOver = await YouTubeSyncState.updateOne(
    { key: "youtube", lockToken: token, quotaDay: { $ne: today } },
    { $set: { quotaDay: today, apiRequestsToday: 1 } },
  ).exec();
  if (rolledOver.modifiedCount === 1) return true;

  const state = await YouTubeSyncState.findOneAndUpdate(
    {
      key: "youtube",
      lockToken: token,
      quotaDay: today,
      apiRequestsToday: { $lt: dailyApiRequestLimit },
    },
    { $inc: { apiRequestsToday: 1 } },
    { returnDocument: "after" },
  )
    .select("+lockToken")
    .exec();
  return state !== null;
}

async function renewSyncLock(token: string): Promise<boolean> {
  const result = await YouTubeSyncState.updateOne(
    { key: "youtube", lockToken: token },
    { $set: { lockedUntil: new Date(Date.now() + syncLockDurationMs) } },
  ).exec();
  return result.modifiedCount === 1;
}

async function saveRssVideo(
  channelObjectId: Types.ObjectId,
  video: Awaited<ReturnType<typeof fetchYouTubeChannelFeed>>["videos"][number],
  now: Date,
) {
  await YouTubeVideo.updateOne(
    { youtubeVideoId: video.youtubeVideoId },
    {
      $setOnInsert: {
        youtubeVideoId: video.youtubeVideoId,
        channel: channelObjectId,
        title: video.title,
        watchUrl: video.watchUrl,
        viewCount: 0,
        isActive: true,
        isFeatured: false,
        isAvailable: true,
        metadataSource: "rss",
      },
      $set: {
        channel: channelObjectId,
        title: video.title,
        description: video.description,
        thumbnailUrl: video.thumbnailUrl,
        publishedAt: video.publishedAt,
        watchUrl: video.watchUrl,
        metadataRefreshedAt: now,
      },
    },
    { upsert: true, runValidators: true },
  ).exec();
}

async function synchronizeChannel(
  channel: {
    _id: Types.ObjectId;
    youtubeChannelId: string;
  },
  token: string,
  apiKey: string | undefined,
): Promise<{ count: number; newVideoCount: number; apiRequests: number }> {
  const now = new Date();
  const feed = await fetchYouTubeChannelFeed(channel.youtubeChannelId);
  const ids = feed.videos.map((video) => video.youtubeVideoId);

  if (feed.channelTitle) {
    await YouTubeChannel.updateOne(
      { _id: channel._id },
      { $set: { title: feed.channelTitle } },
    ).exec();
  }

  const existing = ids.length
    ? await YouTubeVideo.find({ youtubeVideoId: { $in: ids } })
        .select("youtubeVideoId metadataCheckedAt metadataSource")
        .lean()
        .exec()
    : [];
  const existingById = new Map(
    existing.map((video) => [video.youtubeVideoId, video]),
  );
  const newVideoCount = feed.videos.filter(
    (video) => !existingById.has(video.youtubeVideoId),
  ).length;
  const staleApiVideos = await YouTubeVideo.find({
    channel: channel._id,
    metadataSource: "api",
    $or: [
      { metadataCheckedAt: null },
      {
        metadataCheckedAt: {
          $lte: new Date(now.getTime() - metadataRefreshAgeMs),
        },
      },
    ],
  })
    .sort({ metadataCheckedAt: 1 })
    .limit(50)
    .select("youtubeVideoId")
    .lean()
    .exec();
  const staleIds = staleApiVideos.map((video) => video.youtubeVideoId);
  const needsApiRefresh = [
    ...new Set([
      ...feed.videos
        .filter((video) => !existingById.has(video.youtubeVideoId))
        .map((video) => video.youtubeVideoId),
      ...staleIds,
    ]),
  ].slice(0, 50);

  let apiRequests = 0;
  let apiChecked = false;
  let details: Awaited<ReturnType<typeof fetchYouTubeVideoDetails>> = [];
  if (apiKey && needsApiRefresh.length && (await reserveApiRequest(token))) {
    apiRequests = 1;
    details = await fetchYouTubeVideoDetails(
      needsApiRefresh,
      channel.youtubeChannelId,
      apiKey,
    );
    apiChecked = true;
  }

  const detailsById = new Map(
    details.map((detail) => [detail.youtubeVideoId, detail]),
  );
  for (const video of feed.videos) {
    await saveRssVideo(channel._id, video, now);
  }

  for (const detail of details) {
    await YouTubeVideo.updateOne(
      { youtubeVideoId: detail.youtubeVideoId, channel: channel._id },
      {
        $set: {
          title: detail.title,
          description: detail.description,
          thumbnailUrl: detail.thumbnailUrl,
          publishedAt: detail.publishedAt,
          durationSeconds: detail.durationSeconds,
          viewCount: detail.viewCount,
          watchUrl: detail.watchUrl,
          isAvailable: detail.isAvailable,
          ...(detail.isAvailable ? {} : { unavailableAt: now }),
          metadataSource: "api",
          metadataCheckedAt: now,
          metadataRefreshedAt: now,
        },
        ...(detail.isAvailable ? { $unset: { unavailableAt: 1 } } : {}),
      },
      { runValidators: true },
    ).exec();
  }

  const missingApiIds = apiChecked
    ? needsApiRefresh.filter((id) => !detailsById.has(id))
    : [];
  if (missingApiIds.length) {
    await YouTubeVideo.updateMany(
      {
        youtubeVideoId: { $in: missingApiIds },
        channel: channel._id,
      },
      {
        $set: {
          isAvailable: false,
          viewCount: 0,
          unavailableAt: now,
          metadataSource: "api",
          metadataCheckedAt: now,
          metadataRefreshedAt: now,
          metadataClearedAt: now,
        },
        $unset: { description: 1, thumbnailUrl: 1, durationSeconds: 1 },
      },
    ).exec();
  }

  await YouTubeVideo.updateMany(
    {
      channel: channel._id,
      metadataSource: "api",
      metadataCheckedAt: {
        $lte: new Date(now.getTime() - metadataMaximumAgeMs),
      },
    },
    {
      $set: {
        isAvailable: false,
        viewCount: 0,
        metadataClearedAt: now,
      },
      $unset: { description: 1, thumbnailUrl: 1, durationSeconds: 1 },
    },
  ).exec();

  await YouTubeChannel.updateOne(
    { _id: channel._id },
    { $set: { lastSyncedAt: now }, $unset: { lastError: 1 } },
  ).exec();
  return { count: feed.videos.length, newVideoCount, apiRequests };
}

export async function syncYouTubeChannels(options: {
  force?: boolean;
} = {}): Promise<YouTubeSyncResult> {
  await connectToDatabase();
  const now = new Date();
  const state = await YouTubeSyncState.findOne({ key: "youtube" })
    .select("+lockToken +apiKey")
    .lean()
    .exec();
  if (state && !state.enabled) {
    return {
      status: "disabled",
      channelCount: 0,
      videoCount: 0,
      newVideoCount: 0,
      apiRequests: 0,
    };
  }
  if (
    !options.force &&
    state?.lastAttemptAt &&
    now.getTime() - state.lastAttemptAt.getTime() <
      state.syncIntervalMinutes * 60 * 1000
  ) {
    return {
      status: "skipped",
      channelCount: 0,
      videoCount: 0,
      newVideoCount: 0,
      apiRequests: 0,
    };
  }

  const token = randomUUID();
  if (!(await acquireSyncLock(token))) {
    return {
      status: "locked",
      channelCount: 0,
      videoCount: 0,
      newVideoCount: 0,
      apiRequests: 0,
    };
  }

  let videoCount = 0;
  let newVideoCount = 0;
  let apiRequests = 0;
  let error: string | undefined;

  try {
    const { YOUTUBE_API_KEY: environmentApiKey, YOUTUBE_CHANNEL_ID: environmentChannelId } = getServerEnv();
    const apiKey = state?.apiKey || environmentApiKey;
    const featuredChannelId = state?.featuredChannelId || environmentChannelId;
    if (featuredChannelId) {
      if (!isValidYouTubeChannelId(featuredChannelId)) {
        throw new Error("YOUTUBE_CHANNEL_ID is not a valid YouTube channel ID.");
      }
      await YouTubeChannel.updateOne(
        { youtubeChannelId: featuredChannelId },
        {
          $setOnInsert: {
            youtubeChannelId: featuredChannelId,
            title: featuredChannelId,
            isActive: true,
            priority: 0,
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      ).exec();
    }

    const channels = await YouTubeChannel.find({
      isActive: true,
      deletedAt: null,
    })
      .sort({ priority: -1, createdAt: 1 })
      .select("_id youtubeChannelId")
      .lean()
      .exec();
    for (const channel of channels) {
      try {
        if (!(await renewSyncLock(token))) {
          throw new YouTubeSyncLockLostError();
        }
        const result = await synchronizeChannel(
          channel,
          token,
          apiKey,
        );
        videoCount += result.count;
        newVideoCount += result.newVideoCount;
        apiRequests += result.apiRequests;
      } catch (channelError) {
        if (channelError instanceof YouTubeSyncLockLostError) throw channelError;
        error = errorMessage(channelError);
        await YouTubeChannel.updateOne(
          { _id: channel._id },
          { $set: { lastError: error } },
        ).exec();
      }
    }

    await YouTubeSyncState.updateOne(
      { key: "youtube", lockToken: token },
      {
        $set: {
          lastSyncedAt: now,
          ...(error ? { lastError: error } : {}),
        },
        $unset: {
          lockToken: 1,
          lockedUntil: 1,
          ...(error ? {} : { lastError: 1 }),
        },
      },
    ).exec();
    if (newVideoCount > 0) {
      try {
        await sendPushNotification("new-videos", {
          title: "New videos",
          body: `${newVideoCount} new video${newVideoCount === 1 ? "" : "s"} are available.`,
          href: "/videos",
        });
      } catch (pushError) {
        console.error("[youtube] New-video push notification failed", pushError);
      }
    }
    return {
      status: "synced",
      channelCount: channels.length,
      videoCount,
      newVideoCount,
      apiRequests,
      error,
    };
  } catch (syncError) {
    error = errorMessage(syncError);
    await YouTubeSyncState.updateOne(
      { key: "youtube", lockToken: token },
      {
        $set: { lastError: error },
        $unset: { lockToken: 1, lockedUntil: 1 },
      },
    ).exec();
    throw syncError;
  }
}

export function isValidYouTubeChannelId(value: string): boolean {
  return /^UC[A-Za-z0-9_-]{22}$/.test(value);
}

export function isYouTubeApiQuotaAvailable(
  requestsToday: number,
  quotaDay: string,
  date = new Date(),
): boolean {
  return quotaDay !== utcDay(date) || requestsToday < dailyApiRequestLimit;
}

export function isValidYouTubeVideoId(value: string): boolean {
  return isYouTubeVideoId(value);
}

export { dailyApiRequestLimit };
