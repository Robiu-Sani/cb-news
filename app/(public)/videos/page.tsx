import type { Metadata } from "next";
import Image from "next/image";

import { connectToDatabase } from "@/lib/mongodb";
import { YouTubeVideo } from "@/models/youtube-video";
import { connection } from "next/server";

export const metadata: Metadata = { title: "ভিডিও" };
export const instant = false;

export default async function VideosPage() {
  await connection();
  let videos: Array<{
    youtubeVideoId: string;
    title: string;
    titleBn?: string;
    thumbnailUrl?: string;
    watchUrl: string;
  }> = [];
  try {
    await connectToDatabase();
    videos = await YouTubeVideo.find({ isActive: true, deletedAt: null })
      .sort({ publishedAt: -1 })
      .limit(24)
      .lean()
      .exec();
  } catch (error) {
    console.error("[public] videos failed", error);
  }

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <h1 className="mb-6 border-b-2 border-primary pb-3 text-2xl font-black">ভিডিও</h1>
      {videos.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((video) => (
            <article className="rounded-xl border bg-card p-3" key={video.youtubeVideoId}>
              {video.thumbnailUrl ? (
                <div className="relative aspect-video overflow-hidden rounded-lg">
                  <Image src={video.thumbnailUrl} alt="" fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
                </div>
              ) : null}
              <a href={video.watchUrl} target="_blank" rel="noreferrer" className="mt-3 block font-bold leading-6 hover:text-primary">
                {video.titleBn ?? video.title}
              </a>
            </article>
          ))}
        </div>
      ) : <p className="py-20 text-center text-sm text-muted-foreground">এখনও কোনো ভিডিও যুক্ত হয়নি।</p>}
    </main>
  );
}
