import { connection } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { getPublicBaseUrl } from "@/lib/seo";
import {
  fallbackWebsiteSettings,
  getPublicWebsiteSettings,
} from "@/lib/cms/settings";
import { News } from "@/models/news";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  await connection();
  await connectToDatabase();
  const baseUrl = getPublicBaseUrl().toString().replace(/\/$/, "");
  let settings = fallbackWebsiteSettings;
  try {
    settings = await getPublicWebsiteSettings();
  } catch (error) {
    console.error("[rss] Unable to load feed branding", error);
  }
  const items = await News.find({
    status: "published",
    deletedAt: null,
    sourceType: "original",
    publishedAt: { $lte: new Date() },
  })
    .select("title titleBn slug description publishedAt updatedAt")
    .sort({ publishedAt: -1, _id: -1 })
    .limit(50)
    .lean()
    .exec();
  const itemXml = items
    .map((item) => {
      const url = `${baseUrl}/news/${item.slug}`;
      const title = item.titleBn || item.title;
      const publishedAt = item.publishedAt ?? item.updatedAt ?? new Date();
      return `<item><title>${escapeXml(title)}</title><link>${escapeXml(url)}</link><guid isPermaLink="true">${escapeXml(url)}</guid><description>${escapeXml(item.description)}</description><pubDate>${publishedAt.toUTCString()}</pubDate></item>`;
    })
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escapeXml(settings.siteName)}</title><link>${escapeXml(baseUrl)}</link><description>${escapeXml(settings.description)}</description><language>${settings.defaultLanguage}</language>${itemXml}</channel></rss>`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=900, stale-while-revalidate=3600",
    },
  });
}
