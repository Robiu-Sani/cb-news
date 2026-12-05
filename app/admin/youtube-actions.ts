"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import {
  isValidYouTubeChannelId,
  syncYouTubeChannels,
} from "@/lib/youtube/service";
import { fetchYouTubeChannelFeed } from "@/lib/youtube/providers/youtube";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeSyncState } from "@/models/youtube-sync-state";
import { YouTubeVideo } from "@/models/youtube-video";
import { ManualYouTubeVideo } from "@/models/manual-youtube-video";
import { extractYouTubeVideoId, youtubeThumbnailUrl } from "@/lib/youtube/video-input";

const channelIdSchema = z.string().trim().refine(isValidYouTubeChannelId);

export async function saveYouTubeSourceSettings(formData: FormData) {
  await requirePermission("youtube.manage");
  const input = z.object({
    channelId: channelIdSchema,
    apiKey: z.string().trim().max(256).optional(),
    clearApiKey: z.boolean(),
  }).parse({
    channelId: formData.get("channelId"),
    apiKey: formData.get("apiKey") || undefined,
    clearApiKey: formData.get("clearApiKey") === "on",
  });
  await connectToDatabase();
  const update: Record<string, unknown> = {
    $set: { featuredChannelId: input.channelId },
    $setOnInsert: {
      key: "youtube",
      enabled: true,
      syncIntervalMinutes: 60,
      apiRequestsToday: 0,
      quotaDay: "",
    },
  };
  if (input.apiKey) (update.$set as Record<string, unknown>).apiKey = input.apiKey;
  if (input.clearApiKey) update.$unset = { apiKey: 1 };
  await YouTubeSyncState.findOneAndUpdate(
    { key: "youtube" },
    update,
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();

  const channel = await YouTubeChannel.findOne({ youtubeChannelId: input.channelId }).exec();
  if (channel) {
    channel.isActive = true;
    channel.deletedAt = undefined;
    channel.lastError = undefined;
    await channel.save();
  } else {
    await YouTubeChannel.create({
      youtubeChannelId: input.channelId,
      title: input.channelId,
      isActive: true,
      priority: 10000,
      subscriberCount: 0,
    });
  }
  revalidateYoutubeAdmin();
}

export async function addYouTubeChannel(formData: FormData) {
  await requirePermission("youtube.manage");
  const youtubeChannelId = channelIdSchema.parse(formData.get("youtubeChannelId"));
  const priority = z.coerce.number().int().min(0).max(10000).parse(
    formData.get("priority") || 0,
  );
  await connectToDatabase();
  const existing = await YouTubeChannel.findOne({ youtubeChannelId }).exec();
  if (existing && !existing.deletedAt) {
    throw new Error("This YouTube channel is already configured.");
  }
  const feed = await fetchYouTubeChannelFeed(youtubeChannelId);
  const title =
    z.string().trim().max(200).parse(formData.get("title") || "") ||
    feed.channelTitle ||
    youtubeChannelId;

  if (existing) {
    existing.title = title;
    existing.priority = priority;
    existing.isActive = formData.get("isActive") === "on";
    existing.deletedAt = undefined;
    existing.lastError = undefined;
    await existing.save();
  } else {
    await YouTubeChannel.create({
      youtubeChannelId,
      title,
      priority,
      isActive: formData.get("isActive") === "on",
      subscriberCount: 0,
    });
  }
  revalidateYoutubeAdmin();
}

export async function updateYouTubeChannel(id: string, formData: FormData) {
  await requirePermission("youtube.manage");
  if (!Types.ObjectId.isValid(id)) throw new Error("Invalid channel ID.");
  const input = z
    .object({
      title: z.string().trim().min(1).max(200),
      titleBn: z.string().trim().max(220).optional(),
      description: z.string().trim().max(5000).optional(),
      priority: z.coerce.number().int().min(0).max(10000),
      isActive: z.boolean(),
    })
    .parse({
      title: formData.get("title"),
      titleBn: formData.get("titleBn") || undefined,
      description: formData.get("description") || undefined,
      priority: formData.get("priority"),
      isActive: formData.get("isActive") === "on",
    });
  await connectToDatabase();
  const channel = await YouTubeChannel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).exec();
  if (!channel) throw new Error("YouTube channel not found.");
  revalidateYoutubeAdmin();
}

export async function deleteYouTubeChannel(id: string) {
  await requirePermission("youtube.manage");
  if (!Types.ObjectId.isValid(id)) throw new Error("Invalid channel ID.");
  await connectToDatabase();
  const channel = await YouTubeChannel.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), isActive: false } },
    { returnDocument: "after" },
  ).exec();
  if (!channel) throw new Error("YouTube channel not found.");
  await YouTubeVideo.updateMany(
    { channel: channel._id },
    { $set: { isActive: false } },
  ).exec();
  revalidateYoutubeAdmin();
}

export async function setYouTubeVideoState(
  id: string,
  state: "active" | "inactive" | "featured" | "unfeatured",
) {
  await requirePermission("youtube.manage");
  if (!Types.ObjectId.isValid(id)) throw new Error("Invalid video ID.");
  await connectToDatabase();
  const video = await YouTubeVideo.findOne({ _id: id, deletedAt: null }).exec();
  if (!video) throw new Error("YouTube video not found.");
  if (state === "active" && video.isAvailable === false) {
    throw new Error("An unavailable YouTube video cannot be made visible.");
  }
  video.isActive = state === "active" ? true : state === "inactive" ? false : video.isActive;
  video.isFeatured =
    state === "featured" ? true : state === "unfeatured" ? false : video.isFeatured;
  await video.save();
  revalidateYoutubeAdmin();
}

export async function addManualYouTubeVideo(formData: FormData) {
  await requirePermission("youtube.manage");
  const input = z.object({
    videoInput: z.string().trim().min(1).max(4000),
    title: z.string().trim().min(2).max(200),
    titleBn: z.string().trim().max(220).optional(),
    description: z.string().trim().max(5000).optional(),
  }).parse({
    videoInput: formData.get("videoInput"),
    title: formData.get("title"),
    titleBn: formData.get("titleBn") || undefined,
    description: formData.get("description") || undefined,
  });
  const youtubeVideoId = extractYouTubeVideoId(input.videoInput);
  await connectToDatabase();
  const syncedVideo = await YouTubeVideo.findOne({ youtubeVideoId, deletedAt: null }).select("_id").lean().exec();
  if (syncedVideo) {
    throw new Error("This video already comes from a configured YouTube channel.");
  }
  await ManualYouTubeVideo.findOneAndUpdate(
    { youtubeVideoId },
    {
      $set: {
        title: input.title,
        titleBn: input.titleBn || undefined,
        description: input.description || undefined,
        thumbnailUrl: youtubeThumbnailUrl(youtubeVideoId),
        watchUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
        publishedAt: new Date(),
        isActive: true,
        deletedAt: null,
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  revalidateYoutubeAdmin();
}

export async function setManualYouTubeVideoActive(id: string, active: boolean) {
  await requirePermission("youtube.manage");
  if (!Types.ObjectId.isValid(id)) throw new Error("Invalid video ID.");
  await connectToDatabase();
  const result = await ManualYouTubeVideo.updateOne(
    { _id: id, deletedAt: null },
    { $set: { isActive: active } },
  ).exec();
  if (!result.matchedCount) throw new Error("YouTube video not found.");
  revalidateYoutubeAdmin();
}

export async function deleteManualYouTubeVideo(id: string) {
  await requirePermission("youtube.manage");
  if (!Types.ObjectId.isValid(id)) throw new Error("Invalid video ID.");
  await connectToDatabase();
  const result = await ManualYouTubeVideo.updateOne(
    { _id: id, deletedAt: null },
    { $set: { isActive: false, deletedAt: new Date() } },
  ).exec();
  if (!result.matchedCount) throw new Error("YouTube video not found.");
  revalidateYoutubeAdmin();
}

export async function syncYouTubeNow() {
  await requirePermission("youtube.manage");
  await syncYouTubeChannels({ force: true });
  revalidateYoutubeAdmin();
}

export async function updateYouTubeSyncSettings(formData: FormData) {
  await requirePermission("youtube.manage");
  const input = z
    .object({
      enabled: z.boolean(),
      syncIntervalMinutes: z.coerce.number().int().min(15).max(1440),
    })
    .parse({
      enabled: formData.get("enabled") === "on",
      syncIntervalMinutes: formData.get("syncIntervalMinutes"),
    });
  await connectToDatabase();
  await YouTubeSyncState.findOneAndUpdate(
    { key: "youtube" },
    { $set: input, $setOnInsert: { key: "youtube" } },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  revalidateYoutubeAdmin();
}

function revalidateYoutubeAdmin() {
  revalidatePath("/admin/videos");
  revalidatePath("/videos");
  revalidatePath("/");
}
