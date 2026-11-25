import assert from "node:assert/strict";
import test from "node:test";

import {
  fetchYouTubeVideoDetails,
  isSafeYouTubeThumbnail,
  normalizeYouTubeRssItem,
  parseYouTubeChannelFeed,
} from "@/lib/youtube/providers/youtube";
import {
  dailyApiRequestLimit,
  isYouTubeApiQuotaAvailable,
} from "@/lib/youtube/service";

const channelId = `UC${"a".repeat(22)}`;
const videoId = "abcdefghijk";

test("RSS feed normalization validates channel and video IDs and keeps the original player URL", async () => {
  const parsed = await parseYouTubeChannelFeed(
    `<feed><title>Channel News</title><entry>
      <id>yt:video:${videoId}</id>
      <yt:videoId>${videoId}</yt:videoId>
      <yt:channelId>${channelId}</yt:channelId>
      <title>  New report &amp; update  </title>
      <link rel="alternate" href="https://www.youtube.com/watch?v=${videoId}" />
      <published>2025-01-02T03:04:05Z</published>
    </entry></feed>`,
    channelId,
  );
  assert.equal(parsed.channelTitle, "Channel News");
  assert.equal(parsed.videos.length, 1);
  assert.equal(parsed.videos[0].youtubeVideoId, videoId);
  assert.equal(parsed.videos[0].youtubeChannelId, channelId);
  assert.equal(parsed.videos[0].title, "New report & update");
  assert.equal(parsed.videos[0].watchUrl, `https://www.youtube.com/watch?v=${videoId}`);
  assert.equal(parsed.videos[0].publishedAt?.toISOString(), "2025-01-02T03:04:05.000Z");
  await assert.rejects(
    parseYouTubeChannelFeed(
      `<feed><entry><yt:channelId>UC${"b".repeat(22)}</yt:channelId></entry></feed>`,
      channelId,
    ),
    /did not match/,
  );
});

test("RSS normalization rejects malformed IDs, mismatched channels, and unsafe thumbnails", () => {
  assert.equal(
    normalizeYouTubeRssItem(
      { title: "Video", youtubeVideoId: "invalid", youtubeChannelId: channelId },
      channelId,
    ),
    null,
  );
  assert.equal(
    normalizeYouTubeRssItem(
      { title: "Video", youtubeVideoId: videoId, youtubeChannelId: `UC${"b".repeat(22)}` },
      channelId,
    ),
    null,
  );
  assert.equal(isSafeYouTubeThumbnail("https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg"), true);
  assert.equal(isSafeYouTubeThumbnail("https://example.test/image.jpg"), false);
  assert.equal(isSafeYouTubeThumbnail("javascript:alert(1)"), false);
});

test("Data API enrichment requests are bounded and normalize unavailable status without rehosting media", async () => {
  let requestedUrl: URL | undefined;
  const videos = await fetchYouTubeVideoDetails(
    [videoId, videoId],
    channelId,
    "server-api-key",
    async (input) => {
      requestedUrl = new URL(input.toString());
      return Response.json({
        items: [
          {
            id: videoId,
            snippet: {
              channelId,
              title: "API title",
              description: "Short metadata",
              publishedAt: "2025-01-02T03:04:05Z",
              thumbnails: {
                high: { url: "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg" },
              },
            },
            contentDetails: { duration: "PT2M3S" },
            statistics: { viewCount: "42" },
            status: { privacyStatus: "private" },
          },
        ],
      });

      test("daily YouTube API quota stops at the limit and resets on the next UTC day", () => {
        const today = new Date("2025-03-10T12:00:00.000Z");
        assert.equal(isYouTubeApiQuotaAvailable(0, "2025-03-09", today), true);
        assert.equal(isYouTubeApiQuotaAvailable(dailyApiRequestLimit - 1, "2025-03-10", today), true);
        assert.equal(isYouTubeApiQuotaAvailable(dailyApiRequestLimit, "2025-03-10", today), false);
      });
    },
  );
  assert.equal(requestedUrl?.searchParams.get("id"), videoId);
  assert.equal(requestedUrl?.searchParams.get("key"), "server-api-key");
  assert.equal(videos.length, 1);
  assert.equal(videos[0].title, "API title");
  assert.equal(videos[0].durationSeconds, 123);
  assert.equal(videos[0].viewCount, 42);
  assert.equal(videos[0].isAvailable, false);
  assert.equal(videos[0].thumbnailUrl, "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg");
  await assert.rejects(
    fetchYouTubeVideoDetails(
      Array.from({ length: 51 }, (_, index) => `${String(index).padStart(11, "a")}`),
      channelId,
      "server-api-key",
    ),
    RangeError,
  );
});
