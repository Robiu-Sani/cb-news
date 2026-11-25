import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { YouTubeVideo } from "@/models/youtube-video";
import { YouTubeChannel } from "@/models/youtube-channel";

export const instant = false;

type VideoPageProps = { params: Promise<{ videoId: string }> };

export async function generateMetadata({
  params,
}: VideoPageProps): Promise<Metadata> {
  await connection();
  const { videoId } = await params;
  await connectToDatabase();
  const video = await YouTubeVideo.findOne({
    youtubeVideoId: videoId,
    isActive: true,
    isAvailable: { $ne: false },
    deletedAt: null,
  })
    .select("title titleBn")
    .lean()
    .exec();
  return { title: video?.titleBn ?? video?.title ?? "ভিডিও" };
}

export default async function VideoDetailPage({ params }: VideoPageProps) {
  await connection();
  const { videoId } = await params;
  await connectToDatabase();
  const video = await YouTubeVideo.findOne({
    youtubeVideoId: videoId,
    isActive: true,
    isAvailable: true,
    deletedAt: null,
  })
    .lean()
    .exec();
  if (!video) notFound();

  const channel = await YouTubeChannel.findOne({
    _id: video.channel,
    isActive: true,
    deletedAt: null,
  })
    .select("title titleBn youtubeChannelId")
    .lean()
    .exec();
  if (!channel) notFound();

  const related = await YouTubeVideo.find({
    channel: channel._id,
    youtubeVideoId: { $ne: video.youtubeVideoId },
    isActive: true,
    isAvailable: { $ne: false },
    deletedAt: null,
  })
    .sort({ publishedAt: -1, _id: -1 })
    .limit(6)
    .lean()
    .exec();

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <p className="mb-4 text-sm text-muted-foreground">
        <Link className="text-primary underline" href="/videos">ভিডিও</Link>
        {" / "}{channel.titleBn ?? channel.title}
      </p>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article>
          <div className="aspect-video overflow-hidden rounded-xl bg-black">
            <iframe
              className="h-full w-full"
              src={`https://www.youtube-nocookie.com/embed/${video.youtubeVideoId}`}
              title={video.titleBn ?? video.title}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
          <h1 className="mt-5 text-2xl font-black">{video.titleBn ?? video.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <Link
              className="text-primary underline"
              href={`https://www.youtube.com/channel/${channel.youtubeChannelId}`}
              target="_blank"
              rel="noreferrer"
            >
              {channel.titleBn ?? channel.title}
            </Link>
            {" · "}Source: YouTube
            {video.publishedAt
              ? ` · ${new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium" }).format(new Date(video.publishedAt))}`
              : ""}
          </p>
          {video.description ? (
            <p className="mt-5 whitespace-pre-wrap text-sm leading-7">{video.description}</p>
          ) : null}
          <p className="mt-4">
            <a className="text-sm text-primary underline" href={video.watchUrl} target="_blank" rel="noreferrer">
              YouTube-এ দেখুন
            </a>
          </p>
        </article>
        <aside>
          <h2 className="mb-3 text-lg font-bold">এই চ্যানেলের আরও ভিডিও</h2>
          <div className="space-y-4">
            {related.map((item) => (
              <Link className="grid grid-cols-[120px_1fr] gap-3" href={`/videos/${item.youtubeVideoId}`} key={item.youtubeVideoId}>
                {item.thumbnailUrl ? (
                  <div className="relative aspect-video overflow-hidden rounded-md">
                    <Image src={item.thumbnailUrl} alt="" fill sizes="120px" className="object-cover" />
                  </div>
                ) : <div className="aspect-video rounded-md bg-secondary" />}
                <span className="text-sm font-semibold leading-5">{item.titleBn ?? item.title}</span>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}
