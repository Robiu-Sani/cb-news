import type { ExternalNewsProviderKey } from "@/models/external-news-article";

export interface NormalizedExternalArticle {
  articleId: string;
  originalUrl: string;
  normalizedUrlHash: string;
  title: string;
  summary?: string;
  sourceName: string;
  language: string;
  categories: string[];
  publishedAt: Date;
}

export interface ProviderFetchResult {
  articles: unknown[];
  nextPage: string | null;
}

export interface ProviderStateSnapshot {
  key: ExternalNewsProviderKey;
  enabled: boolean;
  dailyQuota: number | null;
  cacheTtlDays: number;
  nextPage: string | null;
  hasMore: boolean;
  requestsToday: number;
  creditsUsedToday: number;
  lastFetchedAt?: Date;
  lastAttemptAt?: Date;
  lastError?: string;
}

export interface ProviderStatus {
  key: ExternalNewsProviderKey;
  name: string;
  enabled: boolean;
  isConfigured: boolean;
  dailyQuota: number | null;
  requestsToday: number;
  creditsUsedToday: number;
  remainingCredits: number | null;
  cacheTtlDays: number;
  hasMore: boolean;
  lastFetchedAt?: Date;
  lastAttemptAt?: Date;
  lastError?: string;
}

export interface NewsProviderAdapter {
  readonly key: ExternalNewsProviderKey;
  readonly name: string;
  readonly endpoint: string;
  readonly defaultDailyQuota: number | null;
  isConfigured(): boolean;
  checkQuota(remainingCredits: number | null, batchSize: number): boolean;
  fetchNews(
    cursor: string | null,
    limit: number,
    fetcher?: typeof fetch,
  ): Promise<ProviderFetchResult>;
  normalizeArticle(article: unknown): NormalizedExternalArticle | null;
  getNextPage(result: ProviderFetchResult): string | null;
  getStatus(state: ProviderStateSnapshot): ProviderStatus;
}
