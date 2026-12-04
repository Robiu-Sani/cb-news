import Link from "next/link";

import { connectToDatabase } from "@/lib/mongodb";
import { ManualYouTubeVideo } from "@/models/manual-youtube-video";
import { YouTubeVideo } from "@/models/youtube-video";

type HomeVideo = {
  youtubeVideoId: string;
  title: string;
  titleBn?: string;
  publishedAt?: Date;
};

async function loadLatestVideos(): Promise<HomeVideo[]> {
  await connectToDatabase();
  const [channelVideos, manualVideos] = await Promise.all([
    YouTubeVideo.find({
      isActive: true,
      isAvailable: { $ne: false },
      deletedAt: null,
    })
      .select("youtubeVideoId title titleBn publishedAt")
      .sort({ publishedAt: -1, _id: -1 })
      .limit(4)
      .lean()
      .exec(),
    ManualYouTubeVideo.find({ isActive: true, deletedAt: null })
      .select("youtubeVideoId title titleBn publishedAt")
      .sort({ publishedAt: -1, _id: -1 })
      .limit(4)
      .lean()
      .exec(),
  ]);
  return [...channelVideos, ...manualVideos]
    .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0))
    .slice(0, 4);
}

export async function YouTubeHomeSections() {
  let videos: HomeVideo[];
  try {
    videos = await loadLatestVideos();
  } catch (error) {
    console.error("[public] Unable to load latest YouTube videos", error);
    return null;
  }
  if (!videos.length) return null;

  return (
    <section aria-labelledby="latest-videos-title" className="mt-10 overflow-hidden py-2 text-foreground sm:py-4">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
        <div>
          <p className="text-xs font-black uppercase tracking-[.2em] text-primary">দেখুন · শুনুন · জানুন</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl" id="latest-videos-title">সাম্প্রতিক ভিডিও</h2>
          <p className="mt-1 text-sm text-muted-foreground">নিউজরুমের বাছাই করা সর্বশেষ ইউটিউব ভিডিও</p>
        </div>
        <Link className="inline-flex items-center gap-2 rounded full border border-primary/30 px-4 py-2.5 text-sm font-black text-primary transition hover:bg-primary/10" href="/videos">
          সব ভিডিও দেখুন <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {videos.map((video, index) => (
          <article className="group min-w-0 overflow-hidden" key={video.youtubeVideoId}>
            <div className="relative aspect-video overflow-hidden rounded xl bg-black">
              <iframe
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="absolute inset-0 h-full w-full"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                src={`https://www.youtube-nocookie.com/embed/${video.youtubeVideoId}`}
                title={video.titleBn || video.title}
              />
            </div>
            <div className="p-4">
              <p className="text-[10px] font-black uppercase tracking-[.15em] text-primary">ভিডিও · {String(index + 1).padStart(2, "0")}</p>
              <h3 className="mt-2 line-clamp-2 min-h-12 text-sm font-bold leading-6 sm:text-base">
                <Link className="transition hover:text-primary" href={`/videos/${video.youtubeVideoId}`}>{video.titleBn || video.title}</Link>
              </h3>
              <p className="mt-2 text-xs text-muted-foreground">YouTube</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
