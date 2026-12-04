import "server-only";

import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

export interface ExternalArticleRow {
  id: string;
  articleId: string;
  title: string;
  slug: string | null;
  link: string;
  description: string | null;
  content: string | null;
  keywords: string;
  creator: string;
  language: string | null;
  country: string;
  category: string;
  datatype: string | null;
  pubDate: string | null;
  pubDateTZ: string | null;
  fetchedAt: string;
  imageUrl: string | null;
  videoUrl: string | null;
  sourceId: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  sourceIcon: string | null;
  sourcePriority: number | null;
  sentiment: string | null;
  sentimentStats: string;
  aiTag: string;
  aiRegion: string;
  aiOrg: string;
  aiSummary: string | null;
  isDuplicate: number;
  createdAt: string;
  updatedAt: string;
}

let database: Database.Database | null = null;

function resolveDatabaseFile(): string {
  const configured = process.env.EXTERNAL_NEWS_DATABASE_URL?.trim().replace(/^file:/, "");
  if (!configured) return path.join(process.cwd(), "data", "external-news.db");
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(/* turbopackIgnore: true */ process.cwd(), configured);
}

export function getExternalNewsDatabase(): Database.Database {
  if (database) return database;

  const file = resolveDatabaseFile();
  mkdirSync(path.dirname(file), { recursive: true });
  database = new Database(file);
  database.pragma("journal_mode = WAL");
  database.pragma("busy_timeout = 5000");
  database.pragma("foreign_keys = ON");

  database.exec(`
    CREATE TABLE IF NOT EXISTS external_articles (
      id TEXT PRIMARY KEY,
      articleId TEXT NOT NULL,
      title TEXT NOT NULL,
      slug TEXT,
      link TEXT,
      description TEXT,
      content TEXT,
      keywords TEXT NOT NULL DEFAULT '[]',
      creator TEXT NOT NULL DEFAULT '[]',
      language TEXT,
      country TEXT NOT NULL DEFAULT '[]',
      category TEXT NOT NULL DEFAULT '[]',
      datatype TEXT,
      pubDate TEXT,
      pubDateTZ TEXT,
      fetchedAt TEXT NOT NULL,
      imageUrl TEXT,
      videoUrl TEXT,
      sourceId TEXT,
      sourceName TEXT,
      sourceUrl TEXT,
      sourceIcon TEXT,
      sourcePriority INTEGER,
      sentiment TEXT,
      sentimentStats TEXT NOT NULL DEFAULT '{}',
      aiTag TEXT NOT NULL DEFAULT '[]',
      aiRegion TEXT NOT NULL DEFAULT '[]',
      aiOrg TEXT NOT NULL DEFAULT '[]',
      aiSummary TEXT,
      isDuplicate INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(articleId)
    );
    CREATE INDEX IF NOT EXISTS idx_external_article_id ON external_articles(articleId);
    CREATE INDEX IF NOT EXISTS idx_external_pub_date ON external_articles(pubDate DESC);
    CREATE INDEX IF NOT EXISTS idx_external_fetched_at ON external_articles(fetchedAt DESC);
    CREATE INDEX IF NOT EXISTS idx_external_source_id ON external_articles(sourceId);
    CREATE INDEX IF NOT EXISTS idx_external_source_name ON external_articles(sourceName);
    CREATE INDEX IF NOT EXISTS idx_external_language ON external_articles(language);
    CREATE INDEX IF NOT EXISTS idx_external_category ON external_articles(category);
    CREATE INDEX IF NOT EXISTS idx_external_country ON external_articles(country);
    CREATE TABLE IF NOT EXISTS external_news_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Migration-safe column additions for a database created by an older build.
  const columns = new Set(
    (database.prepare("PRAGMA table_info(external_articles)").all() as Array<{ name: string }>).map(
      (column) => column.name,
    ),
  );
  const migrations: Record<string, string> = {
    slug: "ALTER TABLE external_articles ADD COLUMN slug TEXT",
    sourcePriority: "ALTER TABLE external_articles ADD COLUMN sourcePriority INTEGER",
  };
  for (const [name, statement] of Object.entries(migrations)) {
    if (!columns.has(name)) database.exec(statement);
  }

  return database;
}

export function closeExternalNewsDatabase(): void {
  database?.close();
  database = null;
}

export function getMeta(key: string): string | null {
  const row = getExternalNewsDatabase()
    .prepare("SELECT value FROM external_news_meta WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setMeta(key: string, value: string): void {
  getExternalNewsDatabase()
    .prepare(
      `INSERT INTO external_news_meta(key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    )
    .run(key, value);
}

export function getExternalNewsMaxStorage(): number {
  const configured = Number.parseInt(process.env.EXTERNAL_NEWS_MAX_STORAGE ?? "", 10);
  return Number.isInteger(configured) && configured > 0
    ? Math.min(configured, 2000)
    : 2000;
}
