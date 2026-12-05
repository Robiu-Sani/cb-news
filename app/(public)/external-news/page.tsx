import type { Metadata } from "next";
import { connection } from "next/server";

import { ExternalNewsArchive } from "@/components/public/external-news-archive";
import { ExternalNewsAdvertisement } from "@/components/public/external-news-advertisement";
import { syncExternalNews } from "@/lib/external-news/service";
import {
  listExternalNewsKeywords,
  listExternalNewsPage,
} from "@/repositories/external-news";

export const metadata: Metadata = {
  title: "বিশ্ব সংবাদ",
  description: "সাম্প্রতিক আন্তর্জাতিক ও আঞ্চলিক সংবাদ খুঁজুন এবং পড়ুন।",
};

export default async function ExternalNewsArchivePage() {
  await connection();
  try {
    await syncExternalNews("refresh", { bypassMinimumInterval: true });
  } catch (error) {
    console.warn("[public] External news refresh failed; showing cached articles.", error);
  }
  const [initialPage, recommendedKeywords] = await Promise.all([
    listExternalNewsPage({ limit: 30 }),
    listExternalNewsKeywords(24),
  ]);

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8">
      <ExternalNewsAdvertisement />
      <header className="mb-6">
        <p className="text-xs font-bold tracking-[0.16em] text-blue-700 dark:text-blue-300">
          আন্তর্জাতিক সংবাদ
        </p>
        <h1 className="mt-2 text-3xl font-black">সব বিশ্ব সংবাদ</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          শিরোনাম, উৎস, বিভাগ, সময় অথবা প্রস্তাবিত কীওয়ার্ড দিয়ে সংবাদ খুঁজুন।
          সম্পূর্ণ প্রতিবেদন পড়তে মূল প্রকাশকের লিংক ব্যবহার করুন।
        </p>
      </header>
      <ExternalNewsArchive
        initialHasMore={initialPage.hasMore}
        initialItems={initialPage.items}
        recommendedKeywords={recommendedKeywords}
      />
    </main>
  );
}
