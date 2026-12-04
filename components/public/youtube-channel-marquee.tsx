import Image from "next/image";
import Link from "next/link";

import { getServerEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeSyncState } from "@/models/youtube-sync-state";
import { YouTubeVideo } from "@/models/youtube-video";

type ChannelVideo = {
  youtubeVideoId: string;
  title: string;
  titleBn?: string;
  thumbnailUrl?: string;
};

type FeaturedChannelVideos = {
  channel: { title: string; titleBn?: string; youtubeChannelId: string };
  videos: ChannelVideo[];
};

async function loadFeaturedChannelVideos(): Promise<FeaturedChannelVideos | null> {
  try {
    await connectToDatabase();
    const [settings, firstChannel] = await Promise.all([
      YouTubeSyncState.findOne({ key: "youtube" }).select("featuredChannelId").lean().exec(),
      YouTubeChannel.findOne({ isActive: true, deletedAt: null })
        .sort({ priority: -1, title: 1 }).select("youtubeChannelId").lean().exec(),
    ]);
    const channelId = settings?.featuredChannelId ?? getServerEnv().YOUTUBE_CHANNEL_ID ?? firstChannel?.youtubeChannelId;
    if (!channelId) return null;

    const channel = await YouTubeChannel.findOne({ youtubeChannelId: channelId, isActive: true, deletedAt: null })
      .select("title titleBn youtubeChannelId").lean().exec();
    if (!channel) return null;

    const videos = await YouTubeVideo.find({
      channel: channel._id,
      isActive: true,
      isAvailable: { $ne: false },
      deletedAt: null,
    })
      .select("youtubeVideoId title titleBn thumbnailUrl publishedAt")
      .sort({ publishedAt: -1, _id: -1 })
      .limit(12)
      .lean()
      .exec();
    return videos.length ? { channel, videos } : null;
  } catch (error) {
    console.error("[public] Unable to load featured YouTube channel", error);
    return null;
  }
}

function ChannelVideoCard({ video }: { video: ChannelVideo }) {
  return (
    <article className="w-[min(280px,76vw)] shrink-0 overflow-hidden">
      <Link className="group block" href={`/videos/${video.youtubeVideoId}`}>
        <span className="relative block aspect-video overflow-hidden rounded-xl bg-secondary">
          {video.thumbnailUrl ? <Image alt="" className="object-cover transition duration-500 group-hover:scale-[1.04]" fill sizes="280px" src={video.thumbnailUrl} /> : null}
          <span aria-hidden="true" className="absolute bottom-2 left-2 grid h-8 w-8 place-items-center rounded-full bg-red-600 text-xs text-white">▶</span>
        </span>
        <span className="mt-3 block line-clamp-2 text-sm font-bold leading-5 group-hover:text-primary">{video.titleBn ?? video.title}</span>
      </Link>
    </article>
  );
}

export async function YouTubeChannelMarquee() {
  const data = await loadFeaturedChannelVideos();
  if (!data) return null;
  const { channel, videos } = data;

  return (
    <section aria-labelledby="channel-video-marquee-title" className="mt-8 overflow-hidden py-3">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[.18em] text-primary">{channel.titleBn ?? channel.title}</p>
          <h2 className="mt-1 text-xl font-black sm:text-2xl" id="channel-video-marquee-title">চ্যানেলের আরও ভিডিও</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="rounded-full border border-primary/30 px-4 py-2 text-sm font-bold text-primary transition hover:bg-primary/10" href={`/videos?channel=${encodeURIComponent(channel.youtubeChannelId)}`}>
            সব ভিডিও দেখুন
          </Link>
          <a className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700" href={`https://www.youtube.com/channel/${channel.youtubeChannelId}?sub_confirmation=1`} rel="noreferrer" target="_blank">
            চ্যানেল সাবস্ক্রাইব করুন ↗
          </a>
        </div>
      </header>
      <div className="youtube-channel-marquee overflow-hidden">
        <div className="youtube-channel-marquee-track flex w-max gap-5 pr-5">
          <div className="flex shrink-0 gap-5">
            {videos.map((video) => <ChannelVideoCard key={video.youtubeVideoId} video={video} />)}
          </div>
          <div aria-hidden="true" className="flex shrink-0 gap-5" inert>
            {videos.map((video) => <ChannelVideoCard key={`${video.youtubeVideoId}-copy`} video={video} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
