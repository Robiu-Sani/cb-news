import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { youtubeEmbedUrl } from "@/lib/youtube/video-input";
import { ManualYouTubeVideo } from "@/models/manual-youtube-video";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeVideo } from "@/models/youtube-video";

export const instant = false;

type VideoPageProps = { params: Promise<{ videoId: string }> };

export async function generateMetadata({ params }: VideoPageProps): Promise<Metadata> {
  await connection();
  const { videoId } = await params;
  await connectToDatabase();
  const synced = await YouTubeVideo.findOne({ youtubeVideoId: videoId, isActive: true, isAvailable: { $ne: false }, deletedAt: null })
    .select("title titleBn").lean().exec();
  const manual = synced ? null : await ManualYouTubeVideo.findOne({ youtubeVideoId: videoId, isActive: true, deletedAt: null })
    .select("title titleBn").lean().exec();
  return { title: synced?.titleBn ?? synced?.title ?? manual?.titleBn ?? manual?.title ?? "ভিডিও" };
}

export default async function VideoDetailPage({ params }: VideoPageProps) {
  await connection();
  const { videoId } = await params;
  await connectToDatabase();
  const syncedVideo = await YouTubeVideo.findOne({
    youtubeVideoId: videoId,
    isActive: true,
    isAvailable: { $ne: false },
    deletedAt: null,
  }).lean().exec();
  const manualVideo = syncedVideo ? null : await ManualYouTubeVideo.findOne({
    youtubeVideoId: videoId,
    isActive: true,
    deletedAt: null,
  }).lean().exec();
  const video = syncedVideo ?? manualVideo;
  if (!video) notFound();

  const channel = syncedVideo
    ? await YouTubeChannel.findOne({ _id: syncedVideo.channel, isActive: true, deletedAt: null })
        .select("title titleBn youtubeChannelId").lean().exec()
    : null;
  if (syncedVideo && !channel) notFound();

  const [channelRelated, manualRelated] = await Promise.all([
    channel
      ? YouTubeVideo.find({
          channel: channel._id,
          youtubeVideoId: { $ne: video.youtubeVideoId },
          isActive: true,
          isAvailable: { $ne: false },
          deletedAt: null,
        })
          .select("youtubeVideoId title titleBn thumbnailUrl")
          .sort({ publishedAt: -1, _id: -1 }).limit(6).lean().exec()
      : Promise.resolve([]),
    ManualYouTubeVideo.find({ youtubeVideoId: { $ne: video.youtubeVideoId }, isActive: true, deletedAt: null })
      .select("youtubeVideoId title titleBn thumbnailUrl")
      .sort({ publishedAt: -1, _id: -1 }).limit(6).lean().exec(),
  ]);
  const related = [...channelRelated, ...manualRelated].slice(0, 6);

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8">
      <p className="mb-5 text-sm text-muted-foreground">
        <Link className="font-semibold text-primary underline" href="/videos">সব ভিডিও</Link>
        {" / "}{channel?.titleBn ?? channel?.title ?? "সম্পাদকের বাছাই"}
      </p>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="min-w-0">
          <div className="aspect-video overflow-hidden rounded-2xl bg-black shadow-xl">
            <iframe
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="h-full w-full"
              loading="eager"
              referrerPolicy="strict-origin-when-cross-origin"
              src={youtubeEmbedUrl(video.youtubeVideoId)}
              title={video.titleBn ?? video.title}
            />
          </div>
          <h1 className="mt-5 text-2xl font-black sm:text-3xl">{video.titleBn ?? video.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {channel ? (
              <Link className="text-primary underline" href={`https://www.youtube.com/channel/${channel.youtubeChannelId}`} rel="noreferrer" target="_blank">
                {channel.titleBn ?? channel.title}
              </Link>
            ) : <span className="text-primary">সম্পাদকের বাছাই</span>}
            {" · YouTube · "}{video.publishedAt ? new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(video.publishedAt)) : ""}
          </p>
          {video.description ? <p className="mt-5 whitespace-pre-wrap text-sm leading-7">{video.description}</p> : null}
          <a className="mt-5 inline-flex rounded-full border px-4 py-2 text-sm font-bold text-primary hover:bg-muted" href={video.watchUrl} rel="noreferrer" target="_blank">YouTube-এ দেখুন ↗</a>
        </article>
        <aside>
          <h2 className="mb-4 text-lg font-black">আরও ভিডিও</h2>
          <div className="space-y-4">
            {related.map((item) => (
              <Link className="group grid grid-cols-[120px_1fr] gap-3" href={`/videos/${item.youtubeVideoId}`} key={item.youtubeVideoId}>
                <span className="relative aspect-video overflow-hidden rounded-lg bg-secondary">
                  {item.thumbnailUrl ? <Image alt="" className="object-cover transition group-hover:scale-105" fill sizes="120px" src={item.thumbnailUrl} /> : null}
                </span>
                <span className="line-clamp-3 text-sm font-bold leading-5 group-hover:text-primary">{item.titleBn ?? item.title}</span>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}
