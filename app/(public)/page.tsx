import { ExternalNewsSection } from "@/components/public/external-news-section";
import { GoldPriceFeature } from "@/components/public/gold-price-feature";
import { HomepageMarketsAdvertisement } from "@/components/public/homepage-markets-advertisement";
import { HomepageAdvertisement } from "@/components/public/homepage-advertisement";
import { HomeNewsFeed } from "@/components/public/home-news-feed";
import { YouTubeHomeSections } from "@/components/public/youtube-home-sections";
import { YouTubeChannelMarquee } from "@/components/public/youtube-channel-marquee";
import { FinanceNewsSection } from "@/components/public/finance-news-section";
import { HomeSportsSection } from "@/components/public/home-sports-section";
import {
  listExternalNewsKeywords,
  listExternalNewsPage,
  type ExternalNewsKeyword,
} from "@/repositories/external-news";
import { listNewsFlags, listPublishedNewsPage } from "@/repositories/news";
import { syncExternalNews } from "@/lib/external-news/service";
import { connection } from "next/server";
import { Suspense } from "react";

export const instant = false;

export default async function HomePage() {
  await connection();
  let latest: Awaited<ReturnType<typeof listPublishedNewsPage>> | null = null;
  let featuredStories: Awaited<ReturnType<typeof listNewsFlags>> = [];
  let externalNews: Awaited<ReturnType<typeof listExternalNewsPage>> = {
    items: [],
    limit: 30,
    page: 1,
    total: 0,
    totalPages: 0,
    hasMore: false,
  };
  let recommendedKeywords: ExternalNewsKeyword[] = [];

  try {
    [latest, featuredStories] = await Promise.all([
      listPublishedNewsPage({ limit: 24 }),
      listNewsFlags({ isFeatured: true, limit: 1 }),
    ]);
  } catch (error) {
    console.error("[public] Unable to load homepage news", error);
  }

  const selectedLead = featuredStories[0];
  const homepageItems = (selectedLead
    ? [selectedLead, ...(latest?.items ?? []).filter((item) => item.slug !== selectedLead.slug)]
    : latest?.items ?? []
  ).map((item) => {
    const category = item.category && typeof item.category === "object"
      ? item.category as { name?: string; nameBn?: string; slug?: string }
      : null;

    // Pass only JSON-safe fields across the Server Component/Client Component boundary.
    return {
      title: item.title,
      titleBn: item.titleBn,
      slug: item.slug,
      description: item.description,
      featuredImage: item.featuredImage,
      publishedAt: item.publishedAt?.toISOString() ?? undefined,
      category: category
        ? { name: category.name, nameBn: category.nameBn, slug: category.slug }
        : undefined,
    };
  });

  try {
    await syncExternalNews("refresh", { bypassMinimumInterval: true });
  } catch (error) {
    console.warn("[public] External news refresh failed; showing cached articles.", error);
  }
  try {
    [externalNews, recommendedKeywords] = await Promise.all([
      listExternalNewsPage({ limit: 30 }),
      listExternalNewsKeywords(24),
    ]);
  } catch (error) {
    console.error("[public] Unable to load cached external news", error);
  }

  return (
    <main className="mx-auto min-h-screen max-w-[1180px] px-4 pb-12 sm:px-6">
      <HomeNewsFeed
        initialItems={homepageItems}
        initialCursor={latest?.nextCursor
          ? {
              publishedAt: latest.nextCursor.publishedAt.toISOString(),
              id: latest.nextCursor.id,
            }
          : null}
        advertisementSlot={<HomepageAdvertisement />}
      />
      <ExternalNewsSection
        initialItems={externalNews.items}
        recommendedKeywords={recommendedKeywords}
      />
      <HomepageMarketsAdvertisement />
      <Suspense fallback={<div aria-hidden="true" className="mt-10 h-[580px] animate-pulse rounded-[2rem] bg-orange-500/30 sm:h-[500px] lg:h-[460px]" />}>
        <GoldPriceFeature />
      </Suspense>
      <Suspense fallback={<div aria-hidden="true" className="mt-10 h-[620px] animate-pulse rounded-[2rem] bg-[#17120c]" />}>
        <YouTubeHomeSections />
      </Suspense>
      <Suspense fallback={<div aria-hidden="true" className="mt-8 h-64 animate-pulse rounded-xl bg-muted" />}>
        <YouTubeChannelMarquee />
      </Suspense>
      <Suspense fallback={<div aria-hidden="true" className="mt-10 h-[520px] animate-pulse rounded-xl bg-muted" />}>
        <FinanceNewsSection />
      </Suspense>
      <Suspense fallback={<div aria-hidden="true" className="mt-8 h-80 animate-pulse rounded-xl bg-muted" />}>
        <HomeSportsSection />
      </Suspense>
    </main>
  );
}
