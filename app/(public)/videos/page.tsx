import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { ManualYouTubeVideo } from "@/models/manual-youtube-video";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeVideo } from "@/models/youtube-video";

export const metadata: Metadata = { title: "ভিডিও" };
export const instant = false;

type VideoListItem = {
  youtubeVideoId: string;
  title: string;
  titleBn?: string;
  thumbnailUrl?: string;
  publishedAt?: Date;
};

export default async function VideosPage({
  searchParams,
}: {
  searchParams?: Promise<{ channel?: string }>;
}) {
  await connection();
  const selectedChannelId = (await searchParams)?.channel;
  await connectToDatabase();

  let videos: VideoListItem[];
  let channelTitle: string | null = null;
  if (selectedChannelId) {
    const channel = await YouTubeChannel.findOne({
      youtubeChannelId: selectedChannelId,
      isActive: true,
      deletedAt: null,
    }).select("title titleBn").lean().exec();
    channelTitle = channel?.titleBn ?? channel?.title ?? null;
    const rows = channel
      ? await YouTubeVideo.find({
          channel: channel._id,
          isActive: true,
          isAvailable: { $ne: false },
          deletedAt: null,
        })
          .select("youtubeVideoId title titleBn thumbnailUrl publishedAt")
          .sort({ publishedAt: -1, _id: -1 })
          .lean()
          .exec()
      : [];
    videos = rows;
  } else {
    const [channelVideos, manualVideos] = await Promise.all([
      YouTubeVideo.find({ isActive: true, isAvailable: { $ne: false }, deletedAt: null })
        .select("youtubeVideoId title titleBn thumbnailUrl publishedAt")
        .sort({ publishedAt: -1, _id: -1 })
        .lean()
        .exec(),
      ManualYouTubeVideo.find({ isActive: true, deletedAt: null })
        .select("youtubeVideoId title titleBn thumbnailUrl publishedAt")
        .sort({ publishedAt: -1, _id: -1 })
        .lean()
        .exec(),
    ]);
    videos = [...channelVideos, ...manualVideos]
      .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
  }

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="relative mb-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#17120c] via-[#24170b] to-[#3b210a] p-6 text-white sm:p-9">
        <div aria-hidden="true" className="absolute -right-12 -top-24 h-64 w-64 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="relative">
          <p className="text-xs font-black uppercase tracking-[.2em] text-amber-300">NEWSROOM · YOUTUBE</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">{channelTitle ? `${channelTitle} · ভিডিও` : "সব ভিডিও"}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
            {channelTitle ? "এই চ্যানেলের সব প্রকাশিত ভিডিও দেখুন।" : "নিউজরুমের সর্বশেষ ভিডিও ও নির্বাচিত ইউটিউব প্রতিবেদন এক জায়গায় দেখুন।"}
          </p>
          {channelTitle ? <Link className="mt-4 inline-flex rounded-full border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10" href="/videos">সব ভিডিওতে ফিরুন</Link> : null}
        </div>
      </header>

      {videos.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((video, index) => (
            <article className="group overflow-hidden rounded-2xl border bg-card transition hover:-translate-y-1 hover:border-amber-500/50 hover:shadow-xl" key={video.youtubeVideoId}>
              <Link href={`/videos/${video.youtubeVideoId}`}>
                <div className="relative aspect-video overflow-hidden bg-[#17120c]">
                  {video.thumbnailUrl ? <Image alt="" className="object-cover transition duration-500 group-hover:scale-[1.04]" fill priority={index < 3} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" src={video.thumbnailUrl} /> : null}
                  <span aria-hidden="true" className="absolute bottom-3 left-3 grid h-10 w-10 place-items-center rounded-full bg-red-600 text-white shadow-lg">▶</span>
                </div>
                <div className="p-4">
                  <p className="text-[10px] font-black uppercase tracking-[.16em] text-primary">ভিডিও · {formatDate(video.publishedAt)}</p>
                  <h2 className="mt-2 line-clamp-2 text-base font-bold leading-6 group-hover:text-primary">{video.titleBn || video.title}</h2>
                </div>
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">এখনো কোনো ভিডিও প্রকাশ করা হয়নি।</p>
      )}
    </main>
  );
}

function formatDate(value?: Date) {
  return value
    ? new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(value)
    : "সাম্প্রতিক";
}
