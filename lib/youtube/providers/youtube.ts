import "server-only";

import Parser, { type Item } from "rss-parser";

import {
  cleanArticleText,
  isRecord,
  stringValue,
} from "@/lib/external-news/normalize";
import type {
  YouTubeChannelFeed,
  YouTubeRssVideo,
  YouTubeVideoDetails,
} from "@/lib/youtube/types";

const apiEndpoint = "https://www.googleapis.com/youtube/v3/videos";
const feedEndpoint = "https://www.youtube.com/feeds/videos.xml";
const maxFeedBytes = 1_000_000;
const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;

interface YouTubeFeedItem extends Item {
  youtubeVideoId?: string;
  youtubeChannelId?: string;
  mediaGroup?: unknown;
}

interface YouTubeFeed {
  youtubeChannelId?: string;
  title?: string;
}

const parser = new Parser<YouTubeFeed, YouTubeFeedItem>({
  customFields: {
    item: [
      ["yt:videoId", "youtubeVideoId"],
      ["yt:channelId", "youtubeChannelId"],
      ["media:group", "mediaGroup"],
    ],
  },
  timeout: 15_000,
});

function mediaGroupValue(
  mediaGroup: unknown,
  name: string,
): unknown {
  if (!isRecord(mediaGroup)) return undefined;
  return mediaGroup[`media:${name}`] ?? mediaGroup[name];
}

function extractVideoId(item: YouTubeFeedItem): string | undefined {
  const taggedId = stringValue(item.youtubeVideoId);
  if (taggedId) return taggedId;

  const guid = stringValue(item.guid);
  const fromGuid = guid?.match(/yt:video:([A-Za-z0-9_-]{11})$/)?.[1];
  if (fromGuid) return fromGuid;

  try {
    return new URL(item.link ?? "").searchParams.get("v") ?? undefined;
  } catch {
    return undefined;
  }
}

function thumbnailFromMediaGroup(mediaGroup: unknown): string | undefined {
  const rawThumbnail = mediaGroupValue(mediaGroup, "thumbnail");
  const thumbnails = Array.isArray(rawThumbnail) ? rawThumbnail : [rawThumbnail];
  for (const thumbnail of thumbnails) {
    if (!isRecord(thumbnail)) continue;
    const attributes = isRecord(thumbnail.$) ? thumbnail.$ : undefined;
    const url = stringValue(attributes?.url) ?? stringValue(thumbnail.url);
    if (url && isSafeYouTubeThumbnail(url)) return url;
  }
  return undefined;
}

export function isSafeYouTubeThumbnail(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "i.ytimg.com";
  } catch {
    return false;
  }
}

export function normalizeYouTubeRssItem(
  value: unknown,
  requestedChannelId?: string,
): YouTubeRssVideo | null {
  if (!isRecord(value)) return null;
  const item = value as YouTubeFeedItem;
  const youtubeVideoId = extractVideoId(item);
  const youtubeChannelId =
    stringValue(item.youtubeChannelId) ?? requestedChannelId;
  const mediaGroup = item.mediaGroup;
  const title = cleanArticleText(
    item.title ?? mediaGroupValue(mediaGroup, "title"),
    200,
  );
  if (
    !youtubeVideoId ||
    !videoIdPattern.test(youtubeVideoId) ||
    !youtubeChannelId ||
    (requestedChannelId && youtubeChannelId !== requestedChannelId) ||
    !title
  ) {
    return null;
  }

  const publishedAtValue = item.isoDate ?? item.pubDate;
  const parsedPublishedAt = publishedAtValue
    ? new Date(publishedAtValue)
    : null;
  const thumbnail =
    thumbnailFromMediaGroup(mediaGroup) ??
    stringValue(item.enclosure?.url);

  return {
    youtubeVideoId,
    youtubeChannelId,
    title,
    description:
      cleanArticleText(
        item.contentSnippet ??
          item.summary ??
          item.content ??
          mediaGroupValue(mediaGroup, "description"),
        5000,
      ) || undefined,
    thumbnailUrl:
      thumbnail && isSafeYouTubeThumbnail(thumbnail) ? thumbnail : undefined,
    publishedAt:
      parsedPublishedAt && !Number.isNaN(parsedPublishedAt.getTime())
        ? parsedPublishedAt
        : undefined,
    watchUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
  };
}

export async function parseYouTubeChannelFeed(
  xml: string,
  expectedChannelId: string,
): Promise<YouTubeChannelFeed> {
  if (xml.length > maxFeedBytes) {
    throw new Error("YouTube channel RSS response exceeded the size limit.");
  }
  const feed = await parser.parseString(xml);
  const channelId =
    stringValue(feed.youtubeChannelId) ??
    stringValue(feed.items[0]?.youtubeChannelId);
  if (channelId && channelId !== expectedChannelId) {
    throw new Error("YouTube RSS channel ID did not match the configured channel.");
  }
  return {
    channelId: expectedChannelId,
    channelTitle: cleanArticleText(feed.title, 200) || undefined,
    videos: feed.items
      .map((item) => normalizeYouTubeRssItem(item, expectedChannelId))
      .filter((item): item is YouTubeRssVideo => item !== null)
      .slice(0, 15),
  };
}

export async function fetchYouTubeChannelFeed(
  channelId: string,
  fetcher: typeof fetch = fetch,
): Promise<YouTubeChannelFeed> {
  const url = new URL(feedEndpoint);
  url.searchParams.set("channel_id", channelId);
  const response = await fetcher(url, {
    headers: { Accept: "application/atom+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      `YouTube channel RSS request failed (HTTP ${response.status}).`,
    );
  }
  return parseYouTubeChannelFeed(await response.text(), channelId);
}

function safeThumbnailFromApi(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined;
  for (const quality of ["maxres", "standard", "high", "medium", "default"]) {
    const thumbnail = value[quality];
    if (!isRecord(thumbnail)) continue;
    const url = stringValue(thumbnail.url);
    if (url && isSafeYouTubeThumbnail(url)) return url;
  }
  return undefined;
}

function durationInSeconds(value: unknown): number | undefined {
  const duration = stringValue(value);
  const match =
    duration &&
    /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration);
  if (!match) return undefined;
  return (
    Number(match[1] ?? 0) * 3600 +
    Number(match[2] ?? 0) * 60 +
    Number(match[3] ?? 0)
  );
}

function normalizeYouTubeApiVideo(
  value: unknown,
  expectedChannelId: string,
): YouTubeVideoDetails | null {
  if (!isRecord(value) || !isRecord(value.snippet)) return null;
  const youtubeVideoId = stringValue(value.id);
  const youtubeChannelId = stringValue(value.snippet.channelId);
  const title = cleanArticleText(value.snippet.title, 200);
  if (
    !youtubeVideoId ||
    !videoIdPattern.test(youtubeVideoId) ||
    youtubeChannelId !== expectedChannelId ||
    !title
  ) {
    return null;
  }

  const publishedAtString = stringValue(value.snippet.publishedAt);
  const publishedAt = publishedAtString ? new Date(publishedAtString) : null;
  const privacyStatus = isRecord(value.status)
    ? stringValue(value.status.privacyStatus)
    : undefined;
  const statistics = isRecord(value.statistics) ? value.statistics : {};
  const parsedViews = Number(statistics.viewCount ?? 0);

  return {
    youtubeVideoId,
    youtubeChannelId,
    title,
    description:
      cleanArticleText(value.snippet.description, 5000) || undefined,
    thumbnailUrl: safeThumbnailFromApi(value.snippet.thumbnails),
    publishedAt:
      publishedAt && !Number.isNaN(publishedAt.getTime())
        ? publishedAt
        : undefined,
    watchUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
    durationSeconds: durationInSeconds(
      isRecord(value.contentDetails) ? value.contentDetails.duration : undefined,
    ),
    viewCount:
      Number.isFinite(parsedViews) && parsedViews >= 0 ? parsedViews : 0,
    isAvailable: privacyStatus === "public",
  };
}

export async function fetchYouTubeVideoDetails(
  videoIds: string[],
  channelId: string,
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<YouTubeVideoDetails[]> {
  const ids = [...new Set(videoIds)].filter((id) => videoIdPattern.test(id));
  if (!ids.length) return [];
  if (ids.length > 50) {
    throw new RangeError("YouTube videos.list accepts no more than 50 IDs.");
  }
  const url = new URL(apiEndpoint);
  url.searchParams.set(
    "part",
    "snippet,contentDetails,statistics,status",
  );
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("key", apiKey);
  const response = await fetcher(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      `YouTube Data API request failed (HTTP ${response.status}).`,
    );
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.items)) {
    throw new Error("YouTube Data API returned an invalid video list.");
  }
  return payload.items
    .map((item) => normalizeYouTubeApiVideo(item, channelId))
    .filter((video): video is YouTubeVideoDetails => video !== null);
}

export function isYouTubeVideoId(value: string): boolean {
  return videoIdPattern.test(value);
}
