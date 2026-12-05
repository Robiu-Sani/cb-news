import { createClient } from "@libsql/client";
import mongoose from "mongoose";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { connectToDatabase } from "@/lib/mongodb";
import { ExternalNewsCacheArticle } from "@/models/external-news-cache-article";
import type { ExternalNewsCacheArticleFields } from "@/models/external-news-cache-article";
import { ExternalNewsCacheMetadata } from "@/models/external-news-cache-metadata";

const articleColumns = [
  "id",
  "articleId",
  "title",
  "slug",
  "link",
  "description",
  "content",
  "keywords",
  "creator",
  "language",
  "country",
  "category",
  "datatype",
  "pubDate",
  "pubDateTZ",
  "fetchedAt",
  "imageUrl",
  "videoUrl",
  "sourceId",
  "sourceName",
  "sourceUrl",
  "sourceIcon",
  "sourcePriority",
  "sentiment",
  "sentimentStats",
  "aiTag",
  "aiRegion",
  "aiOrg",
  "aiSummary",
  "isDuplicate",
  "createdAt",
  "updatedAt",
] as const;

function parseStringArray(value: unknown): string[] {
  if (typeof value !== "string") return [];
  const parsed: unknown = JSON.parse(value);
  return Array.isArray(parsed)
    ? parsed.filter((item): item is string => typeof item === "string")
    : [];
}

function parseObject(value: unknown): Record<string, unknown> {
  if (typeof value !== "string") return {};
  const parsed: unknown = JSON.parse(value);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

function parseDate(value: unknown, field: string): Date {
  if (typeof value !== "string") {
    throw new Error(`Local SQLite row is missing ${field}.`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Local SQLite row contains an invalid ${field}.`);
  }
  return date;
}

function requiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Local SQLite row is missing ${field}.`);
  }
  return value;
}

function articleFromSqlite(
  row: Record<(typeof articleColumns)[number], unknown>,
): ExternalNewsCacheArticleFields {
  return {
    id: requiredText(row.id, "id"),
    articleId: requiredText(row.articleId, "articleId"),
    title: requiredText(row.title, "title"),
    slug: typeof row.slug === "string" ? row.slug : null,
    link: requiredText(row.link, "link"),
    description: typeof row.description === "string" ? row.description : null,
    content: typeof row.content === "string" ? row.content : null,
    keywords: parseStringArray(row.keywords),
    creator: parseStringArray(row.creator),
    language: typeof row.language === "string" ? row.language : null,
    country: parseStringArray(row.country),
    category: parseStringArray(row.category),
    datatype: typeof row.datatype === "string" ? row.datatype : null,
    pubDate: typeof row.pubDate === "string" ? parseDate(row.pubDate, "pubDate") : null,
    pubDateTZ: typeof row.pubDateTZ === "string" ? row.pubDateTZ : null,
    fetchedAt: parseDate(row.fetchedAt, "fetchedAt"),
    imageUrl: typeof row.imageUrl === "string" ? row.imageUrl : null,
    videoUrl: typeof row.videoUrl === "string" ? row.videoUrl : null,
    sourceId: typeof row.sourceId === "string" ? row.sourceId : null,
    sourceName: typeof row.sourceName === "string" ? row.sourceName : null,
    sourceUrl: typeof row.sourceUrl === "string" ? row.sourceUrl : null,
    sourceIcon: typeof row.sourceIcon === "string" ? row.sourceIcon : null,
    sourcePriority: typeof row.sourcePriority === "number" ? row.sourcePriority : null,
    sentiment: typeof row.sentiment === "string" ? row.sentiment : null,
    sentimentStats: parseObject(row.sentimentStats),
    aiTag: parseStringArray(row.aiTag),
    aiRegion: parseStringArray(row.aiRegion),
    aiOrg: parseStringArray(row.aiOrg),
    aiSummary: typeof row.aiSummary === "string" ? row.aiSummary : null,
    isDuplicate: row.isDuplicate === 1,
    createdAt: parseDate(row.createdAt, "createdAt"),
    updatedAt: parseDate(row.updatedAt, "updatedAt"),
  };
}

async function migrateExternalNews() {
  const sourceValue =
    process.env.EXTERNAL_NEWS_DATABASE_URL?.trim() ||
    "file:./data/external-news.db";
  const sourceUrl = sourceValue.startsWith("file:")
    ? sourceValue
    : pathToFileURL(path.resolve(sourceValue)).href;
  const source = createClient({ url: sourceUrl });

  try {
    await connectToDatabase();
    await Promise.all([
      ExternalNewsCacheArticle.createIndexes(),
      ExternalNewsCacheMetadata.createIndexes(),
    ]);

    const sourceCountResult = await source.execute(
      "SELECT COUNT(*) AS total FROM external_articles",
    );
    const sourceCount = Number(sourceCountResult.rows[0]?.total ?? 0);
    let importedArticles = 0;

    for (let offset = 0; offset < sourceCount; offset += 100) {
      const sourcePage = await source.execute(
        `SELECT ${articleColumns.join(", ")} FROM external_articles
         ORDER BY rowid LIMIT 100 OFFSET ?`,
        [offset],
      );
      const rows = sourcePage.rows as unknown as Array<
        Record<(typeof articleColumns)[number], unknown>
      >;
      for (const row of rows) {
        const article = articleFromSqlite(row);
        const result = await ExternalNewsCacheArticle.updateOne(
          { articleId: article.articleId },
          { $setOnInsert: article },
          { upsert: true, timestamps: false },
        );
        importedArticles += result.upsertedCount;
      }
    }

    const sourceMeta = await source.execute(
      `SELECT key, value FROM external_news_meta
       WHERE key NOT IN ('sync_lock_token', 'sync_locked_until')
       ORDER BY key`,
    );
    let importedMetadata = 0;
    for (const row of sourceMeta.rows) {
      const result = await ExternalNewsCacheMetadata.updateOne(
        { key: String(row.key) },
        { $setOnInsert: { value: String(row.value) } },
        { upsert: true },
      );
      importedMetadata += result.upsertedCount;
    }

    const targetCount = await ExternalNewsCacheArticle.countDocuments();
    if (targetCount < sourceCount) {
      throw new Error(
        `Migration verification failed: MongoDB has ${targetCount} cache articles; the SQLite source has ${sourceCount}.`,
      );
    }

    console.info(
      `[external-news-migration] Source articles: ${sourceCount}; newly imported: ${importedArticles}; MongoDB articles: ${targetCount}; metadata keys imported: ${importedMetadata}.`,
    );
  } finally {
    source.close();
    await mongoose.disconnect();
  }
}

migrateExternalNews().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown migration error.";
  const uri = process.env.MONGODB_URI?.trim();
  const safeMessage = uri ? message.replaceAll(uri, "[redacted]") : message;
  console.error("[external-news-migration] Migration failed:", safeMessage);
  process.exitCode = 1;
});
