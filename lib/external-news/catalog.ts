import type { ExternalNewsProviderKey } from "@/models/external-news-article";

export const externalNewsProviderCatalog: ReadonlyArray<{
  key: ExternalNewsProviderKey;
  name: string;
}> = [
  { key: "newsdata", name: "NewsData.io" },
  { key: "google-news", name: "Google News RSS" },
];
