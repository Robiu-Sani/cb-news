import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { NewsCard } from "@/components/public/news-card";
import { SectionHeading } from "@/components/public/section-heading";
import { getPublicSportsMatches, getSportsProviderStatus } from "@/lib/sports/service";
import { listVisibleCategoryBranch } from "@/repositories/categories";
import { listPublishedNewsInCategories } from "@/repositories/news";

export const metadata: Metadata = {
  title: "খেলাধুলা",
  description: "ক্রিকেট, ফুটবল, টেনিস ও অন্যান্য খেলার সংবাদ এবং সূচি।",
};

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

type PublicMatch = Awaited<ReturnType<typeof getPublicSportsMatches>>[number];

export default async function SportsPage() {
  await connection();
  let matches: Awaited<ReturnType<typeof getPublicSportsMatches>> = [];
  let providerStatus: Awaited<ReturnType<typeof getSportsProviderStatus>> | null =
    null;
  let sportsNews: Awaited<ReturnType<typeof listPublishedNewsInCategories>> = [];
  let sportsBreakingNews: Awaited<
    ReturnType<typeof listPublishedNewsInCategories>
  > = [];
  let providerUnavailable = false;

  try {
    const [branch, publicMatches, status] = await Promise.all([
      listVisibleCategoryBranch("sports"),
      getPublicSportsMatches(),
      getSportsProviderStatus(),
    ]);
    matches = publicMatches;
    providerStatus = status;
    if (branch.root) {
      const categoryIds = branch.categories.map((category) => category._id);
      [sportsNews, sportsBreakingNews] = await Promise.all([
        listPublishedNewsInCategories(categoryIds, { limit: 12 }),
        listPublishedNewsInCategories(categoryIds, {
          limit: 5,
          breakingOnly: true,
        }),
      ]);
    }
  } catch (error) {
    console.error("[sports] Unable to load sports information", error);
    providerUnavailable = true;
  }

  const liveMatches = matches.filter((match) => match.liveNow);

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <SectionHeading title="খেলাধুলা" />
      <nav className="mb-8 flex flex-wrap gap-2" aria-label="খেলার বিভাগ">
        {[
          ["ক্রিকেট", "sports-cricket"],
          ["ফুটবল", "sports-football"],
          ["টেনিস", "sports-tennis"],
          ["অন্যান্য", "sports-other-sports"],
        ].map(([label, slug]) => (
          <Link
            key={slug}
            href={`/category/${slug}`}
            className="rounded-full border px-4 py-2 text-sm hover:border-primary"
          >
            {label}
          </Link>
        ))}
      </nav>

      {liveMatches.length ? (
        <section className="mb-10 rounded-2xl border-2 border-red-500 p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold tracking-widest text-red-600">LIVE</p>
              <h2 className="mt-1 text-2xl font-bold">চলমান ম্যাচ</h2>
            </div>
            <p className="text-xs text-muted-foreground">
              উৎস আপডেট:{" "}
              {providerStatus?.lastFetchedAt
                ? formatDate(providerStatus.lastFetchedAt)
                : "অজানা"}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {liveMatches.map((match) => (
              <MatchCard key={`${match.provider}-${match.providerEventId}`} match={match} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mb-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <SectionHeading title="ম্যাচের সূচি ও ফলাফল" />
          <p className="text-xs text-muted-foreground">
            {providerStatus?.lastFetchedAt
              ? `সর্বশেষ আপডেট: ${formatDate(providerStatus.lastFetchedAt)}`
              : "এখনো কোনো সূচি পাওয়া যায়নি"}
          </p>
        </div>
        {providerUnavailable ? (
          <p className="rounded-xl border p-6 text-sm text-muted-foreground">
            খেলার তথ্য এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।
          </p>
        ) : matches.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {matches.map((match) => (
              <MatchCard key={`${match.provider}-${match.providerEventId}`} match={match} />
            ))}
          </div>
        ) : (
          <p className="rounded-xl border p-6 text-sm text-muted-foreground">
            বর্তমানে কোনো ম্যাচের তথ্য পাওয়া যায়নি। স্কোর বা ম্যাচের অবস্থা অনুমান করে দেখানো হয়।
          </p>
        )}
      </section>

      {sportsBreakingNews.length ? (
        <section className="mb-10 rounded-xl border border-red-500/60 p-5">
          <SectionHeading title="খেলার ব্রেকিং সংবাদ" />
          <ul className="space-y-2">
            {sportsBreakingNews.map((item) => (
              <li key={item.slug}>
                <Link
                  className="font-semibold hover:text-primary"
                  href={`/news/${item.slug}`}
                >
                  {item.titleBn ?? item.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <SectionHeading title="সর্বশেষ খেলার সংবাদ" />
        {sportsNews.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {sportsNews.map((item) => (
              <NewsCard key={item.slug} item={item} featured />
            ))}
          </div>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">
            এখনো খেলার সংবাদ প্রকাশিত হয়নি।
          </p>
        )}
      </section>
    </main>
  );
}

function MatchCard({ match }: { match: PublicMatch }) {
  return (
    <article
      className={`rounded-xl border p-5 ${match.liveNow ? "border-red-500 bg-red-50/50 dark:bg-red-950/20" : "bg-card"}`}
    >
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-semibold uppercase text-muted-foreground">
          {match.sport} · {match.league}
        </span>
        <span
          className={
            match.liveNow ? "font-bold text-red-600" : "text-muted-foreground"
          }
        >
          {match.liveNow
            ? "লাইভ"
            : match.isLiveFromSource
              ? "লাইভ অবস্থা — পুরনো তথ্য"
              : match.sourceStatus ?? "নির্ধারিত"}
        </span>
      </div>
      <h3 className="mt-4 text-lg font-bold">
        {match.homeTeam}{" "}
        {match.homeScore !== undefined || match.awayScore !== undefined
          ? `${match.homeScore ?? "—"} – ${match.awayScore ?? "—"}`
          : "vs"}{" "}
        {match.awayTeam}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {formatDate(match.startsAt)}
        {match.venue ? ` · ${match.venue}` : ""}
      </p>
      <p className="mt-3 text-xs text-muted-foreground">
        উৎস:{" "}
        <a
          className="underline"
          href={match.sourceUrl ?? "https://www.thesportsdb.com/"}
          target="_blank"
          rel="noreferrer"
        >
          {match.sourceName}
        </a>{" "}
        · {match.dataStatus === "manual" ? "ম্যানুয়াল" : "ক্যাশড"}
        {match.fetchedAt ? ` · ${formatDate(match.fetchedAt)}` : ""}
      </p>
    </article>
  );
}
