import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, House, Newspaper, Search } from "lucide-react";

import { APP_SHORT_NAME } from "@/lib/branding";

export const metadata: Metadata = {
  title: "পাতাটি খুঁজে পাওয়া যায়নি",
  description: "আপনি যে পাতাটি খুঁজছেন সেটি পাওয়া যায়নি। সর্বশেষ সংবাদ থেকে পড়া শুরু করুন।",
};

const links = [
  { href: "/latest", label: "সর্বশেষ সংবাদ", en: "Latest news", icon: Newspaper },
  { href: "/sports", label: "খেলাধুলা", en: "Sports", icon: Compass },
  { href: "/search", label: "সংবাদ খুঁজুন", en: "Search stories", icon: Search },
];

export default function NotFound() {
  return (
    <main className="relative isolate flex min-h-[78vh] items-center justify-center overflow-hidden px-4 py-16 sm:px-6">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-40 -top-36 size-[34rem] rounded-full bg-sky-500/10 blur-3xl" />
        <div className="absolute -bottom-48 -right-32 size-[38rem] rounded-full bg-orange-500/10 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--border)_0.7px,transparent_0.7px)] bg-[size:22px_22px] opacity-35" />
      </div>

      <section className="w-full max-w-4xl text-center">
        <Link href="/" className="inline-flex items-center gap-2 rounded-full border bg-card/80 px-4 py-2 text-sm font-black shadow-sm backdrop-blur transition hover:border-primary/50">
          <span className="grid size-7 place-items-center rounded-full bg-primary text-primary-foreground"><Newspaper size={15} /></span>
          {APP_SHORT_NAME}
        </Link>

        <div className="relative mx-auto mt-8 w-fit">
          <div aria-hidden className="absolute inset-0 scale-75 rounded-full bg-primary/20 blur-3xl" />
          <p className="relative select-none bg-gradient-to-br from-primary via-sky-500 to-orange-400 bg-clip-text text-[clamp(9rem,30vw,18rem)] font-black leading-[.78] tracking-[-.1em] text-transparent drop-shadow-sm">404</p>
          <div className="absolute -right-3 top-0 grid size-14 rotate-12 place-items-center rounded-2xl border bg-card text-primary shadow-xl sm:-right-8 sm:size-20">
            <Compass className="size-7 sm:size-10" strokeWidth={1.7} />
          </div>
          <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 rounded-full border bg-card px-4 py-1.5 text-xs font-black tracking-[.2em] text-muted-foreground shadow-md">PAGE NOT FOUND</span>
        </div>

        <h1 className="mt-12 text-3xl font-black tracking-tight sm:text-5xl">এই পাতাটি খুঁজে পাওয়া যায়নি</h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
          ঠিকানাটি বদলে যেতে পারে, অথবা পাতাটি আর নেই। চলুন, এখান থেকে অন্য কোনো খবর খুঁজে দেখি।
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:-translate-y-0.5 hover:shadow-xl">
            <House size={17} /> প্রচ্ছদে ফিরুন
          </Link>
          <Link href="/latest" className="inline-flex h-12 items-center gap-2 rounded-xl border bg-card px-5 text-sm font-bold transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md">
            সর্বশেষ খবর <ArrowRight size={16} />
          </Link>
        </div>

        <div className="mx-auto mt-12 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
          {links.map(({ href, label, en, icon: Icon }) => (
            <Link key={href} href={href} className="group flex items-center gap-3 rounded-2xl border bg-card/80 p-4 shadow-sm backdrop-blur transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary transition group-hover:bg-primary group-hover:text-primary-foreground"><Icon size={18} /></span>
              <span><strong className="block text-sm">{label}</strong><span className="mt-0.5 block text-xs text-muted-foreground">{en}</span></span>
              <ArrowRight className="ml-auto size-4 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" />
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
