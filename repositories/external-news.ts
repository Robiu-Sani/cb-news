import "server-only";

import { randomBytes } from "node:crypto";
import { z } from "zod";

import { ApiError } from "@/lib/api-error";
import { externalNewsProviderCatalog } from "@/lib/external-news/catalog";
import { connectToDatabase } from "@/lib/mongodb";
import {
  followsExternalNewsCursor,
  rankExternalNewsArticle,
} from "@/lib/external-news/pagination";
import { ExternalNewsArticle } from "@/models/external-news-article";

const providerSchema = z.enum(["newsdata", "google-news"]);
const cursorSchema = z.object({
  seed: z.string().regex(/^[a-f\d]{32}$/i),
  snapshotAt: z.number().int().positive(),
  provider: providerSchema.optional(),
  query: z.string().max(100).optional(),
  bucket: z.number().int().min(0).max(3),
  rank: z.string().regex(/^[a-f\d]{64}$/i),
  id: z.string().regex(/^[a-f\d]{24}$/i),
});

export interface ExternalNewsListItem {
  _id: string;
  provider: "newsdata" | "google-news";
  originalUrl: string;
  title: string;
  summary?: string;
  sourceName: string;
  language: string;
  publishedAt: Date;
}

function encodeCursor(value: z.infer<typeof cursorSchema>): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decodeCursor(value: string) {
  if (value.length > 4096) throw new Error("External news cursor is too large.");
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    throw new ApiError("External news cursor is invalid.", 400);
  }
  return cursorSchema.parse(decoded);
}

export async function listExternalNewsPage(input: unknown = {}) {
  const inputSchema = z.object({
    limit: z.coerce.number().int().min(1).max(10).default(10),
    provider: providerSchema.optional(),
    query: z.string().trim().max(100).optional(),
    cursor: z.string().min(1).max(4096).optional(),
  });
  const supplied = inputSchema.parse(input);
  const { limit, cursor: cursorToken } = supplied;
  const cursor = cursorToken ? decodeCursor(cursorToken) : null;
  const provider = supplied.provider ?? cursor?.provider;
  const query = supplied.query || cursor?.query;

  if (
    cursor &&
    ((supplied.provider && supplied.provider !== cursor.provider) ||
      (supplied.query && supplied.query !== cursor.query))
  ) {
    throw new ApiError(
      "External news filters cannot change during pagination.",
      400,
    );
  }

  const snapshotAt = cursor ? new Date(cursor.snapshotAt) : new Date();
  const seed = cursor?.seed ?? randomBytes(16).toString("hex");
  await connectToDatabase();

  const conditions: Record<string, unknown> = {
    expiresAt: { $gt: snapshotAt },
  };
  if (provider) conditions.provider = provider;
  if (query) {
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const term = new RegExp(escaped, "i");
    conditions.$or = [
      { title: term },
      { summary: term },
      { sourceName: term },
    ];
  }

  const articles = await ExternalNewsArticle.find(conditions)
    .select(
      "provider originalUrl title summary sourceName language publishedAt",
    )
    .lean()
    .exec();
  const ranked = articles.map((article) => ({
    article,
    ...rankExternalNewsArticle(
      seed,
      article._id.toString(),
      article.publishedAt,
      snapshotAt,
    ),
  }));
  ranked.sort(
    (left, right) =>
      left.bucket - right.bucket ||
      left.rank.localeCompare(right.rank) ||
      left.id.localeCompare(right.id),
  );

  const start = cursor
    ? ranked.findIndex((item) =>
        followsExternalNewsCursor(item, {
          bucket: cursor.bucket,
          rank: cursor.rank,
          id: cursor.id,
        }),
      )
    : 0;
  const remaining = start < 0 ? [] : ranked.slice(start);
  const hasMore = remaining.length > limit;
  const page = remaining.slice(0, limit);
  const last = page.at(-1);
  const nextCursor = last
    ? encodeCursor({
          seed,
          snapshotAt: snapshotAt.getTime(),
          ...(provider ? { provider } : {}),
          ...(query ? { query } : {}),
          bucket: last.bucket,
          rank: last.rank,
          id: last.id,
        })
    : cursorToken ?? null;

  return {
    items: page.map(({ article }) => ({
      ...article,
      _id: article._id.toString(),
    })) as ExternalNewsListItem[],
    nextCursor,
    hasMore,
    limit,
    providers: externalNewsProviderCatalog,
  };
}
