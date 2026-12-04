import type { Metadata } from "next";
import { connection } from "next/server";

import { SectionHeading } from "@/components/public/section-heading";
import { getGoldMarketData } from "@/lib/market/gold-api";
import { pricePerGramFromBhori } from "@/lib/market/units";
import { listLatestMarketData, listLatestMarketOverviews } from "@/repositories/market-data";

export const metadata: Metadata = {
  title: "বাজার ও অর্থনীতি",
  description: "বাংলাদেশের স্বর্ণ, বিনিময় হার এবং শেয়ারবাজারের উৎস-উল্লেখিত তথ্য।",
};

function formatPrice(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("bn-BD", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toLocaleString("bn-BD")} ${currency}`;
  }
}

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function dataStatusLabel(status?: string) {
  if (status === "live") return "লাইভ";
  if (status === "delayed") return "বিলম্বিত";
  if (status === "cached") return "ক্যাশড";
  return "ম্যানুয়াল";
}

export default async function MarketsPage() {
  await connection();
  let items: Awaited<ReturnType<typeof listLatestMarketData>> = [];
  let overviews: Awaited<ReturnType<typeof listLatestMarketOverviews>> = [];
  let automaticFx: Awaited<ReturnType<typeof getGoldMarketData>> = {
    spot: null,
    goldHistory: [],
    usdBdtHistory: [],
    errors: [],
  };
  let unavailable = false;
  const [marketResult, fxResult] = await Promise.allSettled([
    Promise.all([listLatestMarketData(), listLatestMarketOverviews()]),
    getGoldMarketData(),
  ]);
  if (marketResult.status === "fulfilled") {
    [items, overviews] = marketResult.value;
  } else {
    const error = marketResult.reason;
    console.error("[markets] Unable to load market data", error);
    unavailable = true;
  }
  if (fxResult.status === "fulfilled") {
    automaticFx = fxResult.value;
  } else {
    console.error("[markets] Unable to load automatic USD/BDT data", fxResult.reason);
  }

  const gold = items.filter((item) => item.kind === "gold");
  const rates = items.filter((item) => item.kind === "exchange-rate");
  const lastFxHistory = automaticFx.usdBdtHistory.at(-1);
  const automaticUsdBdt = automaticFx.spot?.usdBdtRate ?? lastFxHistory?.rate ?? null;
  const automaticFxDate = automaticFx.spot?.usdBdtRate
    ? automaticFx.spot.updatedAt
    : lastFxHistory?.date;
  const stocks = items.filter(
    (item) => item.kind === "stock" || item.kind === "index",
  );
  const currentOverview = (exchange: "DSE" | "CSE") =>
    overviews.find((item) => item.exchange === exchange);
  const latestGainers = stocks
    .filter((item) => item.changePercent !== undefined)
    .sort((a, b) => (b.changePercent ?? 0) - (a.changePercent ?? 0))
    .slice(0, 5);
  const latestLosers = [...stocks]
    .filter((item) => item.changePercent !== undefined)
    .sort((a, b) => (a.changePercent ?? 0) - (b.changePercent ?? 0))
    .slice(0, 5);

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <SectionHeading title="বাজার ও অর্থনীতি" />
      {unavailable ? (
        <p className="mb-6 rounded border p-5 text-sm text-muted-foreground">
          বাজারের তথ্য এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।
        </p>
      ) : null}

      <section className="mb-10">
        <SectionHeading title="বাংলাদেশে স্বর্ণের দর" />
        {gold.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {gold.map((item) => (
              <article key={item.symbol} className="rounded border bg-card p-5">
                <p className="text-sm font-semibold text-muted-foreground">
                  {item.name ?? item.symbol}
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {formatPrice(item.price, item.currency)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.unit ?? "প্রতি ভরি"}
                </p>
                <p className="mt-3 text-sm">
                  প্রতি গ্রাম:{" "}
                  {formatPrice(pricePerGramFromBhori(item.price), item.currency)}
                </p>
                <SourceLine item={item} />
              </article>
            ))}
          </div>
        ) : (
          <Unavailable message="বিশ্বস্ত প্রকাশযোগ্য উৎস থেকে স্বর্ণের দর পাওয়া যায়নি। প্রশাসক উৎস-উল্লেখসহ দর যোগ করলে এখানে দেখানো হবে।" />
        )}
      </section>

      <section className="mb-10">
        <SectionHeading title="বিনিময় হার" />
        {automaticUsdBdt !== null || rates.length ? (
          <div className="overflow-x-auto rounded border">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary/60">
                <tr>
                  <th className="p-3">মুদ্রা</th>
                  <th className="p-3">বিনিময় হার</th>
                  <th className="p-3">অবস্থা</th>
                  <th className="p-3">উৎস ও সময়</th>
                </tr>
              </thead>
              <tbody>
                {automaticUsdBdt !== null ? (
                  <tr className="border-t" key="automatic-usd-bdt">
                    <td className="p-3 font-semibold">USD/BDT · API</td>
                    <td className="p-3">1 USD = {formatPrice(automaticUsdBdt, "BDT")}</td>
                    <td className="p-3">{automaticFx.spot?.usdBdtRate !== null && automaticFx.spot?.usdBdtRate !== undefined ? (automaticFx.spot.isStale ? "cached" : "live") : "cached"}</td>
                    <td className="p-3">
                      <a className="underline" href={automaticFx.spot?.usdBdtRate !== null && automaticFx.spot?.usdBdtRate !== undefined ? "https://xaus.com/api/" : "https://fxconverter.tech/developers"} rel="noreferrer" target="_blank">
                        {automaticFx.spot?.usdBdtRate !== null && automaticFx.spot?.usdBdtRate !== undefined ? "XAUS spot API" : "FX Converter history"}
                      </a>
                      {automaticFxDate ? <span className="text-muted-foreground"> · {automaticFxDate}</span> : null}
                    </td>
                  </tr>
                ) : null}
                {rates.filter((item) => item.symbol.toUpperCase() !== "USD_BDT").map((item) => (
                  <tr key={item.symbol} className="border-t">
                    <td className="p-3 font-semibold">{item.name ?? item.symbol}</td>
                    <td className="p-3">
                      ১ {item.symbol.split("_")[0]} ={" "}
                      {formatPrice(item.price, "BDT")}
                    </td>
                    <td className="p-3">{dataStatusLabel(item.dataStatus)}</td>
                    <td className="p-3">
                      <SourceLine item={item} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Unavailable message="এখনো কোনো যাচাইকৃত বিনিময় হার যোগ করা হয়নি।" />
        )}
      </section>

      <section className="mb-10">
        <SectionHeading title="শেয়ারবাজার" />
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          {(["DSE", "CSE"] as const).map((exchange) => {
            const overview = currentOverview(exchange);
            return (
              <article key={exchange} className="rounded border bg-card p-5">
                <h3 className="text-lg font-bold">
                  {exchange === "DSE" ? "ঢাকা স্টক এক্সচেঞ্জ" : "চট্টগ্রাম স্টক এক্সচেঞ্জ"}
                </h3>
                {overview ? (
                  <>
                    <p className="mt-2 text-sm">{overview.summary}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      বাজার:{" "}
                      {overview.marketStatus === "unknown"
                        ? "অজানা"
                        : overview.marketStatus === "open"
                          ? "খোলা"
                          : "বন্ধ"}{" "}
                      · {dataStatusLabel(overview.dataStatus)} ·                       {overview.sourceUrl ? (
                        <a
                          className="underline"
                          href={overview.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {overview.sourceName}
                        </a>
                      ) : (
                        overview.sourceName
                      )}{" "}
                      ·{" "}
                      {formatDate(overview.observedAt)}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    এখনো নির্ভরযোগ্য বাজার-সারাংশ পাওয়া যায়নি।
                  </p>
                )}
              </article>
            );
          })}
        </div>
        {stocks.length ? (
          <div className="grid gap-5 lg:grid-cols-3">
            <MarketList title="সূচক ও শেয়ার" items={stocks} />
            <MarketList title="শীর্ষ উত্থান" items={latestGainers} />
            <MarketList title="শীর্ষ পতন" items={latestLosers} />
          </div>
        ) : (
          <Unavailable message="লাইভ বা অনুমোদিত বিলম্বিত DSE/CSE ফিড সংযুক্ত নেই। প্রশাসকের উৎস-উল্লেখসহ যোগ করা সর্বশেষ তথ্য এখানে প্রকাশিত হবে।" />
        )}
      </section>
    </main>
  );
}

function SourceLine({
  item,
}: {
  item: Awaited<ReturnType<typeof listLatestMarketData>>[number];
}) {
  return (
    <p className="mt-3 text-xs text-muted-foreground">
      {item.sourceUrl ? (
        <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="underline">
          {item.sourceName ?? item.provider}
        </a>
      ) : (
        item.sourceName ?? item.provider
      )}{" "}
      · {dataStatusLabel(item.dataStatus)} · {formatDate(item.quotedAt)}
    </p>
  );
}

function MarketList({
  title,
  items,
}: {
  title: string;
  items: Awaited<ReturnType<typeof listLatestMarketData>>;
}) {
  return (
    <article className="rounded border bg-card p-5">
      <h3 className="mb-3 font-bold">{title}</h3>
      {items.length ? (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={`${item.exchange ?? ""}:${item.symbol}`}
              className="flex items-start justify-between gap-3 border-t pt-3"
            >
              <span>
                <strong className="block">{item.name ?? item.symbol}</strong>
                <span className="text-xs text-muted-foreground">
                  {item.exchange ?? item.symbol}
                </span>
              </span>
              <span className="text-right">
                <strong className="block">
                  {formatPrice(item.price, item.currency)}
                </strong>
                {item.changePercent !== undefined ? (
                  <span
                    className={`text-xs ${item.changePercent >= 0 ? "text-green-700" : "text-red-700"}`}
                  >
                    {item.changePercent > 0 ? "+" : ""}
                    {item.changePercent}%
                  </span>
                ) : null}
              </span>
              <span className="w-full text-xs text-muted-foreground">
                {item.sourceUrl ? (
                  <a
                    className="underline"
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {item.sourceName ?? item.provider}
                  </a>
                ) : (
                  item.sourceName ?? item.provider
                )}{" "}
                · {dataStatusLabel(item.dataStatus)} · {formatDate(item.quotedAt)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">এখনো তথ্য নেই।</p>
      )}
    </article>
  );
}

function Unavailable({ message }: { message: string }) {
  return (
    <p className="rounded border p-5 text-sm text-muted-foreground">
      {message}
    </p>
  );
}
