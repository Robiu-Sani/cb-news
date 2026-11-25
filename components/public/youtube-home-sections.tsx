import Image from "next/image";
import Link from "next/link";

import { connectToDatabase } from "@/lib/mongodb";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeVideo } from "@/models/youtube-video";

async function loadYouTubeSections() {
  await connectToDatabase();
  const channels = await YouTubeChannel.find({
    isActive: true,
    deletedAt: null,
  })
    .sort({ priority: -1, title: 1 })
    .limit(8)
    .lean()
    .exec();
  return Promise.all(
    channels.map(async (channel) => ({
      channel,
      videos: await YouTubeVideo.find({
        channel: channel._id,
        isActive: true,
        isAvailable: { $ne: false },
        deletedAt: null,
      })
        .sort({ isFeatured: -1, publishedAt: -1, _id: -1 })
        .limit(4)
        .lean()
        .exec(),
    })),
  );
}

export async function YouTubeHomeSections() {
  let sections: Awaited<ReturnType<typeof loadYouTubeSections>>;
  try {
    sections = await loadYouTubeSections();
  } catch (error) {
    console.error("[public] Unable to render YouTube channels", error);
    return null;
  }
  const populated = sections.filter(({ videos }) => videos.length > 0);
  if (!populated.length) return null;

  return (
    <div className="space-y-10">
      {populated.map(({ channel, videos }) => (
        <section className="mt-12" key={channel.youtubeChannelId}>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-black">{channel.titleBn ?? channel.title} · ভিডিও</h2>
              <p className="mt-1 text-xs text-muted-foreground">Source: YouTube</p>
            </div>
            <Link
              className="text-sm text-primary underline"
              href={`/videos?channel=${encodeURIComponent(channel.youtubeChannelId)}`}
            >
              সব ভিডিও
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {videos.map((video) => (
              <Link className="overflow-hidden rounded-xl border bg-card p-3" href={`/videos/${video.youtubeVideoId}`} key={video.youtubeVideoId}>
                {video.thumbnailUrl ? (
                  <div className="relative aspect-video overflow-hidden rounded-lg">
                    <Image src={video.thumbnailUrl} alt="" fill sizes="(max-width: 640px) 100vw, 25vw" className="object-cover" />
                  </div>
                ) : (
                  <div className="grid aspect-video place-items-center rounded-lg bg-secondary text-xs">YouTube</div>
                )}
                <h3 className="mt-3 line-clamp-2 text-sm font-bold">{video.titleBn ?? video.title}</h3>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
