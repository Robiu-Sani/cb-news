import type { ExternalNewsProviderKey } from "@/models/external-news-article";
import type { NewsProviderAdapter } from "@/lib/external-news/types";
import { googleNewsProvider } from "@/lib/external-news/providers/google-news";
import { newsDataProvider } from "@/lib/external-news/providers/newsdata";

export const newsProviders: readonly NewsProviderAdapter[] = [
  newsDataProvider,
  googleNewsProvider,
];

export function getNewsProvider(
  key: ExternalNewsProviderKey,
): NewsProviderAdapter {
  const provider = newsProviders.find((item) => item.key === key);
  if (!provider) throw new Error(`Unknown external news provider: ${key}`);
  return provider;
}
