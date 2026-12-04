"use client";

import Image from "next/image";
import { Search, UserRound } from "lucide-react";
import Link from "next/link";
import type { PublicMenuItem, PublicWebsiteSettings } from "@/lib/cms/settings";
import { ThemeToggle } from "@/components/public/theme-toggle";

export function PublicHeader({
  categories,
  breaking,
  settings,
  menu,
}: {
  categories: Array<{ name: string; nameBn: string; slug: string; parentCategory?: unknown }>;
  breaking: Array<{ titleBn?: string; title: string; slug: string }>;
  settings: PublicWebsiteSettings;
  menu: { items: PublicMenuItem[] } | null;
}) {
  const topCategories = categories
    .filter((item) => !item.parentCategory)
    .filter((item) => item.slug !== "industry" && item.slug !== "sports")
    .slice(0, 12);
  const primaryLinks = [
    { href: "/", en: "Home", bn: "\u09aa\u09cd\u09b0\u099a\u09cd\u099b\u09a6" },
    { href: "/latest", en: "Latest", bn: "\u09b8\u09b0\u09cd\u09ac\u09b6\u09c7\u09b7" },
    { href: "/external-news", en: "External News", bn: "\u09ac\u09bf\u09b6\u09cd\u09ac \u09b8\u0982\u09ac\u09be\u09a6" },
    { href: "/videos", en: "Videos", bn: "\u09ad\u09bf\u09a1\u09bf\u0993" },
    { href: "/finance", en: "Finance", bn: "\u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf" },
    { href: "/industry", en: "Industry", bn: "\u09b6\u09bf\u09b2\u09cd\u09aa" },
    { href: "/markets", en: "Markets", bn: "\u09ac\u09be\u099c\u09be\u09b0" },
    { href: "/sports", en: "Sports", bn: "\u0996\u09c7\u09b2\u09be" },
    { href: "/trending", en: "Trending", bn: "\u099c\u09a8\u09aa\u09cd\u09b0\u09bf\u09df" },
  ];
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="Homepage">
          <Image
            src={settings.logoUrl || "/logo.png"}
            alt=""
            width={132}
            height={44}
            className="h-10 w-auto max-w-36 rounded object-contain"
            priority
          />
          <div>
            <p className="truncate font-serif text-xl font-black leading-none">
              {settings.defaultLanguage === "bn" ? settings.siteNameBn : settings.siteName}
            </p>
            <p className="mt-1 truncate text-[10px] tracking-[0.18em] text-muted-foreground">
              {settings.defaultLanguage === "bn" ? settings.taglineBn || settings.tagline : settings.tagline || settings.taglineBn}
            </p>
          </div>
        </Link>
        <nav aria-label="Primary navigation" className="mx-4 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
          <div className="flex min-w-max items-center justify-center gap-4 whitespace-nowrap text-xs font-semibold lg:gap-5 lg:text-sm">
            {primaryLinks.map((item) => (
              <Link className={item.href === "/" ? "text-primary" : "hover:text-primary"} href={item.href} key={item.href}>
                {settings.defaultLanguage === "bn" ? item.bn : item.en}
              </Link>
            ))}
          </div>
        </nav>
        <div className="flex shrink-0 items-center gap-1">
          <Link href="/search" className="grid size-10 place-items-center rounded hover:bg-secondary" aria-label="Search">
            <Search size={18} />
          </Link>
          <ThemeToggle />
          <Link href="/profile" className="grid size-10 place-items-center rounded hover:bg-secondary" aria-label="Account">
            <UserRound size={18} />
          </Link>
        </div>
      </div>
      <nav className="overflow-x-auto border-t" aria-label="Category navigation">
        <div className="mx-auto flex min-w-max max-w-[1180px] items-center gap-6 px-4 py-3 text-sm font-semibold sm:px-6">
          {menu?.items.length ? (
            menu.items
              .filter((item) => item.isVisible)
              .sort((left, right) => left.order - right.order)
              .map((item) => <PrimaryMenuItem item={item} language={settings.defaultLanguage} key={`${item.href}-${item.order}`} />)
          ) : (
            <>
              <Link className="text-primary" href="/">{settings.defaultLanguage === "bn" ? "প্রচ্ছদ" : "Home"}</Link>
              <Link className="hover:text-primary" href="/industry">{settings.defaultLanguage === "bn" ? "শিল্প" : "Industry"}</Link>
              <Link className="hover:text-primary" href="/sports">{settings.defaultLanguage === "bn" ? "খেলা" : "Sports"}</Link>
              <Link className="hover:text-primary" href="/markets">{settings.defaultLanguage === "bn" ? "বাজার" : "Markets"}</Link>
              {topCategories.map((category) => (
                <Link key={category.slug} className="hover:text-primary" href={`/category/${category.slug}`}>
                  {settings.defaultLanguage === "bn" ? category.nameBn : category.name}
                </Link>
              ))}
            </>
          )}
        </div>
      </nav>
      {breaking.length > 0 ? (
        <div className="border-t bg-primary text-primary-foreground">
          <div className="mx-auto flex max-w-[1180px] items-center gap-4 px-4 py-2 text-sm sm:px-6">
            <strong className="shrink-0 rounded bg-primary-foreground px-2 py-1 text-xs text-primary">{settings.defaultLanguage === "bn" ? "ব্রেকিং" : "Breaking"}</strong>
            <div className="overflow-hidden">
              <Link className="block truncate font-semibold" href={`/news/${breaking[0].slug}`}>
                {breaking[0].titleBn ?? breaking[0].title}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}

function PrimaryMenuItem({
  item,
  language,
}: {
  item: PublicMenuItem;
  language: "bn" | "en";
}) {
  const label = language === "bn" ? item.labelBn || item.label : item.label;
  const childItems = item.children
    .filter((child) => child.isVisible)
    .sort((left, right) => left.order - right.order);
  const link = item.isExternal ? (
    <a className="hover:text-primary" href={item.href} target="_blank" rel="noopener noreferrer">{label}</a>
  ) : (
    <Link className="hover:text-primary" href={item.href}>{label}</Link>
  );
  if (!childItems.length) return link;
  return (
    <details className="group relative">
      <summary className="cursor-pointer list-none hover:text-primary">{label}</summary>
      <div className="absolute left-0 top-full z-50 mt-2 min-w-48 rounded border bg-card p-2 shadow-lg">
        {childItems.map((child) => (
          <PrimaryMenuItem item={child} language={language} key={`${child.href}-${child.order}`} />
        ))}
      </div>
    </details>
  );
}
