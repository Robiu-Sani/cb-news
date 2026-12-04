import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import { SectionHeading } from "@/components/public/section-heading";
import { getPublicSportsMatches, getSportsProviderStatus } from "@/lib/sports/service";
import { listVisibleCategoryBranch } from "@/repositories/categories";
import { listPublishedNewsInCategories } from "@/repositories/news";

export const metadata: Metadata = {
  title: "à¦–à§‡à¦²à¦¾à¦§à§à¦²à¦¾",
  description: "à¦•à§à¦°à¦¿à¦•à§‡à¦Ÿ, à¦«à§à¦Ÿà¦¬à¦², à¦Ÿà§‡à¦¨à¦¿à¦¸ à¦“ à¦…à¦¨à§à¦¯à¦¾à¦¨à§à¦¯ à¦–à§‡à¦²à¦¾à¦° à¦¸à¦‚à¦¬à¦¾à¦¦ à¦à¦¬à¦‚ à¦¸à§‚à¦šà¦¿à¥¤",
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
      <SectionHeading title="à¦–à§‡à¦²à¦¾à¦§à§à¦²à¦¾" />
      <nav className="mb-8 flex flex-wrap gap-2" aria-label="à¦–à§‡à¦²à¦¾à¦° à¦¬à¦¿à¦­à¦¾à¦—">
        {[
          ["à¦•à§à¦°à¦¿à¦•à§‡à¦Ÿ", "sports-cricket"],
          ["à¦«à§à¦Ÿà¦¬à¦²", "sports-football"],
          ["à¦Ÿà§‡à¦¨à¦¿à¦¸", "sports-tennis"],
          ["à¦…à¦¨à§à¦¯à¦¾à¦¨à§à¦¯", "sports-other-sports"],
        ].map(([label, slug]) => (
          <Link
            key={slug}
            href={`/category/${slug}`}
            className="rounded border px-4 py-2 text-sm hover:border-primary"
          >
            {label}
          </Link>
        ))}
      </nav>

      {liveMatches.length ? (
        <section className="mb-10 rounded border-2 border-red-500 p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold tracking-widest text-red-600">LIVE</p>
              <h2 className="mt-1 text-2xl font-bold">à¦šà¦²à¦®à¦¾à¦¨ à¦®à§à¦¯à¦¾à¦š</h2>
            </div>
            <p className="text-xs text-muted-foreground">
              à¦‰à§Žà¦¸ à¦†à¦ªà¦¡à§‡à¦Ÿ:{" "}
              {providerStatus?.lastFetchedAt
                ? formatDate(providerStatus.lastFetchedAt)
                : "à¦…à¦œà¦¾à¦¨à¦¾"}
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
          <SectionHeading title="à¦®à§à¦¯à¦¾à¦šà§‡à¦° à¦¸à§‚à¦šà¦¿ à¦“ à¦«à¦²à¦¾à¦«à¦²" />
          <p className="text-xs text-muted-foreground">
            {providerStatus?.lastFetchedAt
              ? `à¦¸à¦°à§à¦¬à¦¶à§‡à¦· à¦†à¦ªà¦¡à§‡à¦Ÿ: ${formatDate(providerStatus.lastFetchedAt)}`
              : "à¦à¦–à¦¨à§‹ à¦•à§‹à¦¨à§‹ à¦¸à§‚à¦šà¦¿ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿"}
          </p>
        </div>
        {providerUnavailable ? (
          <p className="rounded border p-6 text-sm text-muted-foreground">
            à¦–à§‡à¦²à¦¾à¦° à¦¤à¦¥à§à¦¯ à¦à¦–à¦¨ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à¦šà§à¦›à§‡ à¦¨à¦¾à¥¤ à¦ªà¦°à§‡ à¦†à¦¬à¦¾à¦° à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à¦°à§à¦¨à¥¤
          </p>
        ) : matches.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {matches.map((match) => (
              <MatchCard key={`${match.provider}-${match.providerEventId}`} match={match} />
            ))}
          </div>
        ) : (
          <p className="rounded border p-6 text-sm text-muted-foreground">
            à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦•à§‹à¦¨à§‹ à¦®à§à¦¯à¦¾à¦šà§‡à¦° à¦¤à¦¥à§à¦¯ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤ à¦¸à§à¦•à§‹à¦° à¦¬à¦¾ à¦®à§à¦¯à¦¾à¦šà§‡à¦° à¦…à¦¬à¦¸à§à¦¥à¦¾ à¦…à¦¨à§à¦®à¦¾à¦¨ à¦•à¦°à§‡ à¦¦à§‡à¦–à¦¾à¦¨à§‹ à¦¹à§Ÿà¥¤
          </p>
        )}
      </section>

      {sportsBreakingNews.length ? (
        <section className="mb-10 rounded border border-red-500/60 p-5">
          <SectionHeading title="à¦–à§‡à¦²à¦¾à¦° à¦¬à§à¦°à§‡à¦•à¦¿à¦‚ à¦¸à¦‚à¦¬à¦¾à¦¦" />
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
        <SectionHeading title="à¦¸à¦°à§à¦¬à¦¶à§‡à¦· à¦–à§‡à¦²à¦¾à¦° à¦¸à¦‚à¦¬à¦¾à¦¦" />
        {sportsNews.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {sportsNews.map((item, index) => (
              <SportsNewsCard key={item.slug} item={item} index={index} />
            ))}
          </div>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">
            à¦à¦–à¦¨à§‹ à¦–à§‡à¦²à¦¾à¦° à¦¸à¦‚à¦¬à¦¾à¦¦ à¦ªà§à¦°à¦•à¦¾à¦¶à¦¿à¦¤ à¦¹à§Ÿà¦¨à¦¿à¥¤
          </p>
        )}
      </section>
    </main>
  );
}

function MatchCard({ match }: { match: PublicMatch }) {
  const palette = match.liveNow
    ? "from-rose-600 via-red-600 to-orange-500"
    : match.sport === "football"
      ? "from-sky-600 via-blue-600 to-indigo-700"
      : match.sport === "cricket"
        ? "from-emerald-600 via-teal-600 to-cyan-700"
        : "from-violet-600 via-purple-600 to-fuchsia-700";
  return (
    <article className={`overflow-hidden rounded-2xl bg-gradient-to-br ${palette} p-[1px] shadow-lg shadow-slate-900/10`}>
      <div className="h-full rounded-[15px] bg-white/5 p-5 text-white backdrop-blur-sm">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="font-bold uppercase tracking-[.14em] text-white/70">{match.sport} · {match.league}</span>
          <span className={`rounded-full px-2.5 py-1 font-bold ${match.liveNow ? "animate-pulse bg-white text-red-600" : "bg-white/10 text-white/80"}`}>
            {match.liveNow ? "লাইভ" : match.isLiveFromSource ? "লাইভ অবস্থা — পুরনো তথ্য" : match.sourceStatus ?? "নির্ধারিত"}
          </span>
        </div>
        <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="min-w-0 rounded-xl bg-white/10 p-3 text-center ring-1 ring-white/10">
            <p className="line-clamp-2 min-h-10 text-sm font-bold sm:text-base">{match.homeTeam}</p>
            <p className="mt-1 text-3xl font-black tabular-nums">{match.homeScore ?? "—"}</p>
          </div>
          <span aria-label="versus" className="grid size-11 place-items-center rounded-full border border-white/25 bg-white text-xs font-black tracking-wide text-slate-900 shadow-lg">VS</span>
          <div className="min-w-0 rounded-xl bg-white/10 p-3 text-center ring-1 ring-white/10">
            <p className="line-clamp-2 min-h-10 text-sm font-bold sm:text-base">{match.awayTeam}</p>
            <p className="mt-1 text-3xl font-black tabular-nums">{match.awayScore ?? "—"}</p>
          </div>
        </div>
        <p className="mt-4 text-sm text-white/70">{formatDate(match.startsAt)}{match.venue ? ` · ${match.venue}` : ""}</p>
        <p className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs text-white/60">
          <span>উৎস: <a className="underline" href={match.sourceUrl ?? "https://www.thesportsdb.com/"} target="_blank" rel="noreferrer">{match.sourceName}</a></span>
          <span>{match.dataStatus === "manual" ? "ম্যানুয়াল" : "ক্যাশড"}{match.fetchedAt ? ` · ${formatDate(match.fetchedAt)}` : ""}</span>
        </p>
      </div>
    </article>
  );
}

function SportsNewsCard({ item, index }: {
  item: Awaited<ReturnType<typeof listPublishedNewsInCategories>>[number];
  index: number;
}) {
  const themes = ["from-orange-500 to-rose-600", "from-cyan-500 to-blue-700", "from-lime-500 to-emerald-700", "from-fuchsia-500 to-violet-700"];
  const date = item.publishedAt
    ? new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(item.publishedAt))
    : "";
  return (
    <article className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <Link href={`/news/${item.slug}`} className={`relative block aspect-[16/10] overflow-hidden bg-gradient-to-br ${themes[index % themes.length]}`}>
        {item.featuredImage ? <Image src={item.featuredImage} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition duration-500 group-hover:scale-105" /> : <div className="grid h-full place-items-center text-5xl font-black text-white/80">খেলা</div>}
        <span className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white backdrop-blur">খেলার খবর</span>
        <span className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent" />
      </Link>
      <div className="p-5">
        <p className="text-xs font-bold text-primary">{date || "সর্বশেষ"}</p>
        <h3 className="mt-2 line-clamp-3 text-lg font-black leading-snug"><Link className="transition-colors group-hover:text-primary" href={`/news/${item.slug}`}>{item.titleBn ?? item.title}</Link></h3>
        {item.description ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{item.description}</p> : null}
        <Link className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary" href={`/news/${item.slug}`}>বিস্তারিত পড়ুন <span aria-hidden>→</span></Link>
      </div>
    </article>
  );
}
