"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requirePermission } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import {
  isValidYouTubeChannelId,
  syncYouTubeChannels,
} from "@/lib/youtube/service";
import { fetchYouTubeChannelFeed } from "@/lib/youtube/providers/youtube";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeSyncState } from "@/models/youtube-sync-state";
import { YouTubeVideo } from "@/models/youtube-video";

const channelIdSchema = z.string().trim().refine(isValidYouTubeChannelId);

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
    { new: true, runValidators: true },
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
    { new: true },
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
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  revalidateYoutubeAdmin();
}

function revalidateYoutubeAdmin() {
  revalidatePath("/admin/videos");
  revalidatePath("/videos");
  revalidatePath("/");
}
