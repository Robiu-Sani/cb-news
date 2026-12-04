"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import type { GoldHistoryPoint, UsdBdtHistoryPoint } from "@/lib/market/gold-api";

type ChartMode = "gold-bdt" | "gold-usd" | "usd-bdt";
type Range = "1m" | "6m" | "1y" | "5y";
const gramsPerTroyOunce = 31.1034768;
const gramsPerBhori = 11.664;

function formatNumber(value: number, maximumFractionDigits = 2) {
  return new Intl.NumberFormat("bn-BD", { maximumFractionDigits }).format(value);
}

function formatCurrency(value: number, currency: "BDT" | "USD", maximumFractionDigits = 0) {
  return new Intl.NumberFormat("bn-BD", {
    style: "currency",
    currency,
    maximumFractionDigits,
  }).format(value);
}

function formatDate(value: string, options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat("bn-BD", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...options,
  }).format(new Date(`${value}T00:00:00Z`));
}

function nearestFxRate(date: string, history: UsdBdtHistoryPoint[]) {
  let result: number | null = null;
  for (const point of history) {
    if (point.date > date) break;
    result = point.rate;
  }
  return result;
}

function chartValue(mode: ChartMode, gold: GoldHistoryPoint, fx: number | null) {
  if (mode === "gold-usd") return gold.close;
  if (mode === "gold-bdt") return fx === null ? null : gold.close * fx * gramsPerBhori / gramsPerTroyOunce;
  return fx;
}

function chartLabel(mode: ChartMode) {
  if (mode === "gold-bdt") return "আনুমানিক স্বর্ণ · টাকা/ভরি";
  if (mode === "gold-usd") return "বিশ্ববাজারের স্বর্ণ · USD/ট্রয় আউন্স";
  return "ডলার বিনিময় হার · টাকা/USD";
}

function GoldChart({
  data,
  mode,
}: {
  data: Array<{ date: string; value: number }>;
  mode: ChartMode;
}) {
  if (data.length < 2) {
    return (
      <div className="grid h-64 place-items-center rounded 2xl border border-white/10 bg-white/[.03] text-center text-sm text-white/55">
        এই সময়সীমায় রেখাচিত্র দেখানোর মতো তথ্য নেই।
      </div>
    );
  }
  const values = data.map((point) => point.value);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const spread = maxValue - minValue || Math.max(Math.abs(maxValue) * 0.02, 1);
  const coords = data.map((point, index) => ({
    x: 12 + index / (data.length - 1) * 776,
    y: 218 - (point.value - minValue) / spread * 186,
  }));
  const linePoints = coords.map((point) => `${point.x},${point.y}`).join(" ");
  const areaPoints = `12,232 ${linePoints} 788,232`;
  const rising = values.at(-1)! >= values[0];
  const color = rising ? "#FFD166" : "#FB923C";

  return (
    <div className="rounded 2xl border border-white/10 bg-white/[.03] p-2 sm:p-4">
      <svg aria-label={`${chartLabel(mode)} রেখাচিত্র`} className="h-56 w-full overflow-visible sm:h-64" preserveAspectRatio="none" role="img" viewBox="0 0 800 242">
        {[32, 78, 124, 170, 216].map((y) => <line key={y} stroke="white" strokeDasharray="4 8" strokeOpacity=".13" x1="0" x2="800" y1={y} y2={y} />)}
        <defs>
          <linearGradient id="gold-chart-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity=".3" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon fill="url(#gold-chart-fill)" points={areaPoints} />
        <polyline fill="none" points={linePoints} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <circle cx={coords.at(-1)!.x} cy={coords.at(-1)!.y} fill={color} r="5" />
      </svg>
      <div className="flex justify-between px-1 text-[11px] text-white/45">
        <span>{formatDate(data[0].date, { year: "2-digit" })}</span>
        <span>{formatDate(data.at(-1)!.date, { year: "2-digit" })}</span>
      </div>
    </div>
  );
}

export function GoldMarketExplorer({
  spot,
  goldHistory,
  usdBdtHistory,
}: {
  spot: { priceUsdPerOunce: number; updatedAt: string | null; usdBdtRate: number | null; isStale: boolean } | null;
  goldHistory: GoldHistoryPoint[];
  usdBdtHistory: UsdBdtHistoryPoint[];
}) {
  const [mode, setMode] = useState<ChartMode>("gold-bdt");
  const [range, setRange] = useState<Range>("1y");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [appliedDates, setAppliedDates] = useState<{ from: string; to: string } | null>(null);
  const [filterError, setFilterError] = useState("");

  const latestFx = usdBdtHistory.at(-1)?.rate ?? null;
  const usdBdt = spot?.usdBdtRate ?? latestFx;
  const bdtPerBhori = spot && usdBdt
    ? spot.priceUsdPerOunce * usdBdt * gramsPerBhori / gramsPerTroyOunce
    : null;

  const allPoints = useMemo(() => {
    const fxHistory = usdBdtHistory;
    if (mode === "usd-bdt") return fxHistory.map(({ date, rate }) => ({ date, value: rate }));
    return goldHistory.flatMap((point) => {
      const fx = mode === "gold-bdt" ? nearestFxRate(point.date, fxHistory) : null;
      const value = chartValue(mode, point, fx);
      return value === null ? [] : [{ date: point.date, value }];
    });
  }, [goldHistory, mode, usdBdtHistory]);

  const visiblePoints = useMemo(() => {
    if (appliedDates) {
      return allPoints.filter((point) =>
        (!appliedDates.from || point.date >= appliedDates.from) &&
        (!appliedDates.to || point.date <= appliedDates.to),
      );
    }
    const months = range === "1m" ? 1 : range === "6m" ? 6 : range === "1y" ? 12 : 60;
    const cutoff = new Date();
    cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
    const cutoffDate = cutoff.toISOString().slice(0, 10);
    return allPoints.filter((point) => point.date >= cutoffDate);
  }, [allPoints, appliedDates, range]);

  const change = visiblePoints.length > 1
    ? visiblePoints.at(-1)!.value - visiblePoints[0].value
    : null;
  const changePercent = change !== null && visiblePoints[0].value !== 0
    ? change / visiblePoints[0].value * 100
    : null;
  const high = visiblePoints.length ? Math.max(...visiblePoints.map((point) => point.value)) : null;
  const low = visiblePoints.length ? Math.min(...visiblePoints.map((point) => point.value)) : null;

  function applyDateFilter() {
    if (fromDate && toDate && fromDate > toDate) {
      setFilterError("শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।");
      return;
    }
    setFilterError("");
    setAppliedDates({ from: fromDate, to: toDate });
  }

  function chooseRange(nextRange: Range) {
    setRange(nextRange);
    setAppliedDates(null);
    setFilterError("");
  }

  return (
    <section aria-labelledby="gold-price-title" className="relative mt-10 overflow-hidden rounded [2rem] bg-[#f49318] text-[#211506] shadow-[0_28px_80px_-32px_rgba(120,52,0,.65)]">
      <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-32 h-[28rem] w-[28rem] rounded full bg-amber-300/40 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 left-[20%] h-72 w-72 rounded full bg-orange-400/60 blur-3xl" />
      <div className="relative grid gap-5 p-4 sm:p-7 lg:grid-cols-[minmax(260px,.72fr)_minmax(0,1.5fr)] lg:gap-7 lg:p-9">
        <div className="flex flex-col justify-between rounded [1.6rem] border border-black/10 bg-gradient-to-br from-[#ffb940] to-[#ed790c] p-5 sm:p-7">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="rounded full border border-black/15 bg-black/5 px-3 py-1 text-[11px] font-black uppercase tracking-[.16em]">বাজারদর · লাইভ স্পট</span>
              <span className={`flex items-center gap-1.5 text-[11px] font-extrabold ${spot?.isStale ? "text-amber-950" : "text-emerald-950"}`}><span className={`h-2 w-2 rounded full ${spot?.isStale ? "bg-amber-800" : "animate-pulse bg-emerald-700"}`} />{spot?.isStale ? "ক্যাশড দর" : "XAU/USD"}</span>
            </div>
            <div className="mt-6 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-2xl font-black tracking-tight sm:text-3xl" id="gold-price-title">আজকের স্বর্ণের বাজার</h2>
                <p className="mt-2 text-sm font-semibold text-black/60">আন্তর্জাতিক স্পট মূল্য থেকে হিসাব</p>
              </div>
              <Image alt="" aria-hidden="true" className="h-28 w-32 shrink-0 object-contain drop-shadow-xl sm:h-36 sm:w-40" height={380} src="/gold-bars.png" width={560} />
            </div>
            {spot ? (
              <>
                <p className="mt-1 text-4xl font-black leading-none tracking-tight sm:text-5xl">{bdtPerBhori === null ? "—" : formatCurrency(bdtPerBhori, "BDT")}</p>
                <p className="mt-2 text-sm font-extrabold text-black/70">আনুমানিক ২৪ ক্যারেট · প্রতি ভরি</p>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <div className="rounded xl border border-black/10 bg-white/25 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-black/55">বিশ্ববাজার</p>
                    <p className="mt-1 text-base font-black">{formatCurrency(spot.priceUsdPerOunce, "USD", 2)}</p>
                    <p className="text-[10px] font-semibold text-black/55">প্রতি ট্রয় আউন্স</p>
                  </div>
                  <div className="rounded xl border border-black/10 bg-white/25 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-black/55">ডলার বিনিময়</p>
                    <p className="mt-1 text-base font-black">{usdBdt ? `৳${formatNumber(usdBdt, 4)}` : "—"}</p>
                    <p className="text-[10px] font-semibold text-black/55">১ মার্কিন ডলার</p>
                  </div>
                </div>
                {spot.updatedAt ? <p className="mt-3 text-[11px] font-semibold text-black/50">সর্বশেষ আপডেট: {new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(spot.updatedAt))}</p> : null}
              </>
            ) : (
              <p className="mt-5 rounded xl bg-black/5 p-4 text-sm font-semibold">এই মুহূর্তে লাইভ স্বর্ণের দর পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।</p>
            )}
          </div>
          <div className="mt-6 rounded xl border border-black/10 bg-black/[.06] p-3 text-[11px] font-medium leading-5 text-black/60">
            এটি আন্তর্জাতিক স্পট ও USD/BDT রেট দিয়ে হিসাব করা আনুমানিক মূল্য; বাংলাদেশে খুচরা বা BAJUS নির্ধারিত দামের সঙ্গে পার্থক্য হতে পারে।
          </div>
        </div>

        <div className="min-w-0 rounded [1.6rem] bg-[#17120c] p-4 text-white shadow-2xl sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-amber-300">দামের গতিপথ</p>
              <h3 className="mt-1 text-xl font-black sm:text-2xl">স্বর্ণ ও ডলারের ইতিহাস</h3>
            </div>
            <label className="grid gap-1 text-xs font-semibold text-white/60 sm:min-w-56">
              চার্টে দেখুন
              <select className="h-10 rounded xl border border-white/10 bg-[#282016] px-3 text-sm font-bold text-white outline-none focus:border-amber-300" onChange={(event) => { setMode(event.target.value as ChartMode); setAppliedDates(null); }} value={mode}>
                <option value="gold-bdt">স্বর্ণ · টাকা/ভরি (আনুমানিক)</option>
                <option value="gold-usd">স্বর্ণ · USD/ট্রয় আউন্স</option>
                <option value="usd-bdt">ডলার · টাকা/USD</option>
              </select>
            </label>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" aria-label="সময়সীমা বেছে নিন">
              {([ ["1m", "১ মাস"], ["6m", "৬ মাস"], ["1y", "১ বছর"], ["5y", "৫ বছর"] ] as Array<[Range, string]>).map(([value, label]) => (
                <button aria-pressed={!appliedDates && range === value} className={`rounded lg px-3 py-2 text-xs font-extrabold transition ${!appliedDates && range === value ? "bg-amber-300 text-[#211506]" : "bg-white/[.06] text-white/65 hover:bg-white/10 hover:text-white"}`} key={value} onClick={() => chooseRange(value)} type="button">{label}</button>
              ))}
            </div>
            <p className="text-xs font-semibold text-white/45">{chartLabel(mode)}</p>
          </div>

          <div className="mt-4 grid gap-2 rounded xl border border-white/10 bg-white/[.035] p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="grid gap-1 text-[11px] font-semibold text-white/50">শুরুর তারিখ<input className="h-9 min-w-0 rounded lg border border-white/10 bg-[#282016] px-2 text-xs text-white [color-scheme:dark]" max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} type="date" value={fromDate} /></label>
            <label className="grid gap-1 text-[11px] font-semibold text-white/50">শেষ তারিখ<input className="h-9 min-w-0 rounded lg border border-white/10 bg-[#282016] px-2 text-xs text-white [color-scheme:dark]" min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} type="date" value={toDate} /></label>
            <button className="h-9 rounded lg bg-amber-300 px-4 text-xs font-black text-[#211506] transition hover:bg-amber-200" onClick={applyDateFilter} type="button">তারিখ খুঁজুন</button>
            {filterError ? <p className="text-xs font-semibold text-orange-300 sm:col-span-3">{filterError}</p> : null}
          </div>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-white/45">নির্বাচিত সময়ের পরিবর্তন</p>
              <p className={`mt-1 text-xl font-black ${change === null ? "text-white/55" : change >= 0 ? "text-amber-300" : "text-orange-300"}`}>
                {change === null ? "তথ্য অপর্যাপ্ত" : `${change > 0 ? "+" : ""}${mode === "usd-bdt" ? formatNumber(change, 4) : formatNumber(change, mode === "gold-usd" ? 2 : 0)}${mode === "gold-bdt" ? " টাকা" : mode === "gold-usd" ? " USD" : " টাকা/USD"} (${changePercent! > 0 ? "+" : ""}${formatNumber(changePercent!, 2)}%)`}
              </p>
            </div>
            {high !== null && low !== null ? <div className="text-right text-xs text-white/50"><p>সর্বোচ্চ <strong className="ml-1 text-white/80">{formatNumber(high, mode === "gold-usd" || mode === "usd-bdt" ? 2 : 0)}</strong></p><p className="mt-1">সর্বনিম্ন <strong className="ml-1 text-white/80">{formatNumber(low, mode === "gold-usd" || mode === "usd-bdt" ? 2 : 0)}</strong></p></div> : null}
          </div>
          <div className="mt-4"><GoldChart data={visiblePoints} mode={mode} /></div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/40">
            <span>সূত্র: <a className="underline decoration-white/25 underline-offset-2 hover:text-white" href="https://xaus.com/api/" rel="noreferrer" target="_blank">XAUS gold data</a> · <a className="underline decoration-white/25 underline-offset-2 hover:text-white" href="https://fxconverter.tech/developers" rel="noreferrer" target="_blank">FX Converter</a></span>
            <Link className="font-bold text-amber-300 hover:text-amber-200" href="/markets">বাজারদরের বিস্তারিত <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
