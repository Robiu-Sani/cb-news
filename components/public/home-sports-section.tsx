import Link from "next/link";

import { getPublicSportsMatches } from "@/lib/sports/service";
import { listVisibleCategoryBranch } from "@/repositories/categories";
import { listPublishedNewsInCategories } from "@/repositories/news";

const formatMatchDate = (value: Date | string) =>
  new Intl.DateTimeFormat("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));

export async function HomeSportsSection() {
  let matches: Awaited<ReturnType<typeof getPublicSportsMatches>> = [];
  let stories: Awaited<ReturnType<typeof listPublishedNewsInCategories>> = [];
  try {
    const [branch, matchRows] = await Promise.all([
      listVisibleCategoryBranch("sports"),
      getPublicSportsMatches(),
    ]);
    matches = matchRows.slice(0, 4);
    if (branch.root) {
      stories = await listPublishedNewsInCategories(
        branch.categories.map((category) => category._id),
        { limit: 4 },
      );
    }
  } catch (error) {
    console.error("[home] Unable to load sports section", error);
  }

  const liveCount = matches.filter((match) => match.liveNow).length;
  return (
    <section aria-labelledby="home-sports-title" className="mt-10 border-t border-border/70 pt-7">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[.18em] text-primary">Sports desk</p>
          <h2 className="mt-1 text-2xl font-black" id="home-sports-title">খেলার খবর ও ম্যাচ</h2>
          <p className="mt-1 text-sm text-muted-foreground">সর্বশেষ ক্রীড়া সংবাদ, লাইভ স্কোর ও ম্যাচের সূচি</p>
        </div>
        <Link className="rounded-full border border-primary/30 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/10" href="/sports">সব খেলার খবর →</Link>
      </header>

      {matches.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {matches.map((match) => (
            <article className="rounded-xl border bg-card p-4" key={match.provider + ":" + match.providerEventId}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-muted-foreground">{match.sport} · {match.league}</span>
                <span className={match.liveNow ? "rounded-full bg-red-600 px-2 py-1 font-bold text-white" : "text-muted-foreground"}>
                  {match.liveNow ? "● LIVE" : formatMatchDate(match.startsAt)}
                </span>
              </div>
              <h3 className="mt-3 font-bold leading-6">
                {match.homeTeam} <span className="px-1 text-muted-foreground">{match.homeScore !== undefined || match.awayScore !== undefined ? (match.homeScore ?? "—") + " : " + (match.awayScore ?? "—") : "vs"}</span> {match.awayTeam}
              </h3>
              {match.venue ? <p className="mt-1 text-xs text-muted-foreground">{match.venue}</p> : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
          এখন কোনো ম্যাচের স্কোর বা সূচি পাওয়া যাচ্ছে না। সর্বশেষ খেলার খবর দেখুন।
        </div>
      )}

      {stories.length ? (
        <div className="mt-5 grid gap-x-6 divide-y sm:grid-cols-2 sm:divide-y-0">
          {stories.map((story) => (
            <article className="border-border/70 py-3 sm:border-b" key={story.slug}>
              <Link className="font-semibold leading-6 hover:text-primary" href={"/news/" + story.slug}>{story.titleBn || story.title}</Link>
              {story.publishedAt ? <p className="mt-1 text-xs text-muted-foreground">{formatMatchDate(story.publishedAt)}</p> : null}
            </article>
          ))}
        </div>
      ) : null}
      {liveCount > 0 ? <p className="sr-only">{liveCount}টি ম্যাচ এখন চলছে</p> : null}
    </section>
  );
}
