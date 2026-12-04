import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { getPublicBaseUrl } from "@/lib/seo";
import { Category } from "@/models/category";
import { News } from "@/models/news";
import { PageContent } from "@/models/page-content";
import { YouTubeVideo } from "@/models/youtube-video";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const baseUrl = getPublicBaseUrl().toString().replace(/\/$/, "");
  await connectToDatabase();
  const now = new Date();
  const [pages, news, categories, videos] = await Promise.all([
    PageContent.find({ status: "published", deletedAt: null })
      .select("slug updatedAt")
      .sort({ updatedAt: -1 })
      .limit(2000)
      .lean()
      .exec(),
    News.find({
      status: "published",
      deletedAt: null,
      publishedAt: { $lte: now },
      sourceType: "original",
    })
      .select("slug publishedAt updatedAt")
      .sort({ publishedAt: -1 })
      .limit(5000)
      .lean()
      .exec(),
    Category.find({ isActive: true, isVisible: true, deletedAt: null })
      .select("slug updatedAt")
      .sort({ order: 1 })
      .limit(1000)
      .lean()
      .exec(),
    YouTubeVideo.find({
      isActive: true,
      isAvailable: true,
      deletedAt: null,
    })
      .select("youtubeVideoId updatedAt publishedAt")
      .sort({ publishedAt: -1 })
      .limit(1000)
      .lean()
      .exec(),
  ]);
  return [
    { url: baseUrl, lastModified: now, changeFrequency: "hourly", priority: 1 },
    ...["latest", "trending", "industry", "sports", "markets", "videos"].map(
      (slug) => ({
        url: `${baseUrl}/${slug}`,
        lastModified: now,
        changeFrequency: "daily" as const,
        priority: 0.7,
      }),
    ),
    ...pages.map((page) => ({
      url: `${baseUrl}/${page.slug}`,
      lastModified: page.updatedAt ?? now,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...news.map((item) => ({
      url: `${baseUrl}/news/${item.slug}`,
      lastModified: item.updatedAt ?? item.publishedAt ?? now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...categories.map((category) => ({
      url: `${baseUrl}/category/${category.slug}`,
      lastModified: category.updatedAt ?? now,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
    ...videos.map((video) => ({
      url: `${baseUrl}/videos/${video.youtubeVideoId}`,
      lastModified: video.updatedAt ?? video.publishedAt ?? now,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
