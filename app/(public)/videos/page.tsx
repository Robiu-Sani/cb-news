import Image from "next/image";
import Link from "next/link";

import { connectToDatabase } from "@/lib/mongodb";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeVideo } from "@/models/youtube-video";
import { connection } from "next/server";

export const metadata = { title: "ভিডিও" };
export const instant = false;

export default async function VideosPage({
  searchParams,
}: {
  searchParams?: Promise<{ channel?: string }>;
}) {
  await connection();
  const selectedChannelId = (await searchParams)?.channel;
  await connectToDatabase();
  const channels = await YouTubeChannel.find({
    isActive: true,
    deletedAt: null,
    ...(selectedChannelId ? { youtubeChannelId: selectedChannelId } : {}),
  })
    .sort({ priority: -1, title: 1 })
    .lean()
    .exec();
  const channelVideos = await Promise.all(
    channels.map(async (channel) => ({
      channel,
      videos: await YouTubeVideo.find({
        channel: channel._id,
        isActive: true,
        isAvailable: { $ne: false },
        deletedAt: null,
      })
        .sort({ isFeatured: -1, publishedAt: -1, _id: -1 })
        .limit(12)
        .lean()
        .exec(),
    })),
  );
  const visibleChannels = channelVideos.filter(({ videos }) => videos.length);

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <header className="mb-8">
        <h1 className="border-b-2 border-primary pb-3 text-2xl font-black">ভিডিও</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          YouTube-এর মূল প্লেয়ারে ভিডিও দেখুন। প্রতিটি চ্যানেলের ভিডিও আলাদা করে দেখানো হয়েছে।
        </p>
      </header>
      {visibleChannels.length ? (
        <div className="space-y-12">
          {visibleChannels.map(({ channel, videos }) => (
            <section key={channel.youtubeChannelId}>
              <header className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold">{channel.titleBn ?? channel.title}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">Source: YouTube · {channel.youtubeChannelId}</p>
                </div>
                <Link
                  className="text-sm text-primary underline"
                  href={`https://www.youtube.com/channel/${channel.youtubeChannelId}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  মূল চ্যানেল
                </Link>
              </header>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {videos.map((video) => (
                  <article className="overflow-hidden rounded-xl border bg-card p-3" key={video.youtubeVideoId}>
                    <Link href={`/videos/${video.youtubeVideoId}`}>
                      {video.thumbnailUrl ? (
                        <div className="relative aspect-video overflow-hidden rounded-lg">
                          <Image
                            src={video.thumbnailUrl}
                            alt=""
                            fill
                            sizes="(max-width: 640px) 100vw, 33vw"
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <div className="grid aspect-video place-items-center rounded-lg bg-secondary text-sm text-muted-foreground">
                          YouTube
                        </div>
                      )}
                      <h3 className="mt-3 font-bold leading-6 hover:text-primary">
                        {video.titleBn ?? video.title}
                      </h3>
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {video.publishedAt ? new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium" }).format(new Date(video.publishedAt)) : ""}
                      {" · "}Source: YouTube
                    </p>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="py-20 text-center text-sm text-muted-foreground">এখনও কোনো ভিডিও যুক্ত হয়নি।</p>
      )}
    </main>
  );
}
