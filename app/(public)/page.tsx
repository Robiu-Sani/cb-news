import { NewsCard } from "@/components/public/news-card";
import { ExternalNewsSection } from "@/components/public/external-news-section";
import { SectionHeading } from "@/components/public/section-heading";
import { YouTubeHomeSections } from "@/components/public/youtube-home-sections";
import { listVisibleCategories } from "@/repositories/categories";
import { listExternalNewsPage } from "@/repositories/external-news";
import { listNewsFlags, listPublishedNewsPage } from "@/repositories/news";
import { connection } from "next/server";

export const instant = false;

export default async function HomePage() {
  await connection();
  let latest: Awaited<ReturnType<typeof listPublishedNewsPage>> | null = null;
  let trending: Awaited<ReturnType<typeof listNewsFlags>> = [];
  let categories: Awaited<ReturnType<typeof listVisibleCategories>> = [];
  let externalNews: Awaited<ReturnType<typeof listExternalNewsPage>> = {
    items: [],
    nextCursor: null,
    hasMore: false,
    limit: 8,
    providers: [],
  };

  try {
    [latest, trending, categories] = await Promise.all([
      listPublishedNewsPage({ limit: 24 }),
      listNewsFlags({ isTrending: true, limit: 8 }),
      listVisibleCategories(),
    ]);
  } catch (error) {
    console.error("[public] Unable to load homepage", error);
  }

  try {
    externalNews = await listExternalNewsPage({ limit: 8 });
  } catch (error) {
    console.error("[public] Unable to load cached external news", error);
  }

  const lead = latest?.items[0];
  const latestItems = latest?.items.slice(1, 13) ?? [];
  const rootCategories = categories.filter((category) => !category.parentCategory);

  return (
    <main className="mx-auto min-h-screen max-w-[1180px] px-4 py-6 sm:px-6">
      {latest?.items.length ? (
        <>
          <section className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
              {lead ? <NewsCard item={lead} featured /> : null}
              <div className="grid gap-4">
                {latestItems.slice(0, 4).map((item) => <NewsCard key={item.slug} item={item} />)}
              </div>
            </div>
            <aside className="border-l-0 lg:border-l lg:pl-5">
              <SectionHeading title="সর্বশেষ" href="/latest" />
              <div className="space-y-4">
                {latestItems.slice(4, 10).map((item) => <NewsCard key={item.slug} item={item} />)}
              </div>
            </aside>
          </section>

          {trending.length ? (
            <section className="mt-12">
              <SectionHeading title="জনপ্রিয় সংবাদ" href="/trending" />
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {trending.slice(0, 8).map((item) => <NewsCard key={item.slug} item={item} featured />)}
              </div>
            </section>
          ) : null}

          {rootCategories.map((category) => {
            const items = latestItems.filter(
              (item) => {
                const populatedCategory =
                  item.category && typeof item.category === "object"
                    ? (item.category as { slug?: unknown })
                    : null;
                return populatedCategory?.slug && String(populatedCategory.slug) === category.slug;
              },
            );
            if (!items.length) return null;
            return (
              <section className="mt-12" key={category.slug}>
                <SectionHeading title={category.nameBn} href={`/category/${category.slug}`} />
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {items.slice(0, 4).map((item) => <NewsCard key={item.slug} item={item} featured />)}
                </div>
              </section>
            );
          })}
        </>
      ) : (
        <section className="grid min-h-[420px] place-items-center text-center">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-primary">আলোচনাধর্মী সংবাদমাধ্যম</p>
            <h1 className="mt-3 text-3xl font-black">প্রচ্ছদ প্রস্তুত</h1>
            <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
              MongoDB সংযুক্ত হলে প্রকাশিত সংবাদ স্বয়ংক্রিয়ভাবে এখানে দেখাবে।
            </p>
          </div>
        </section>
      )}
      <ExternalNewsSection
        initialCursor={externalNews.nextCursor}
        initialItems={externalNews.items}
      />
      <YouTubeHomeSections />
    </main>
  );
}
