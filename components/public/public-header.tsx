"use client";

import { Search, Moon, Sun, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function PublicHeader({
  categories,
  breaking,
}: {
  categories: Array<{ nameBn: string; slug: string; parentCategory?: unknown }>;
  breaking: Array<{ titleBn?: string; title: string; slug: string }>;
}) {
  const [dark, setDark] = useState(false);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  }

  const topCategories = categories
    .filter((item) => !item.parentCategory)
    .filter((item) => item.slug !== "industry" && item.slug !== "sports")
    .slice(0, 12);

  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="Homepage">
          <span className="grid size-11 place-items-center rounded-full bg-primary text-sm font-black text-primary-foreground">CB</span>
          <div>
            <p className="text-xl font-black leading-none">কোড বীরুনি</p>
            <p className="mt-1 text-[10px] tracking-[0.18em] text-muted-foreground">Code Biruni</p>
          </div>
        </Link>
        <div className="flex items-center gap-1">
          <Link href="/search" className="grid size-10 place-items-center rounded-full hover:bg-secondary" aria-label="Search">
            <Search size={18} />
          </Link>
          <button onClick={toggleTheme} className="grid size-10 place-items-center rounded-full hover:bg-secondary" aria-label="Switch theme" type="button">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link href="/admin" className="grid size-10 place-items-center rounded-full hover:bg-secondary" aria-label="Account">
            <UserRound size={18} />
          </Link>
        </div>
      </div>
      <nav className="overflow-x-auto border-t" aria-label="Primary navigation">
        <div className="mx-auto flex min-w-max max-w-[1180px] items-center gap-6 px-4 py-3 text-sm font-semibold sm:px-6">
          <Link className="text-primary" href="/">প্রচ্ছদ</Link>
          <Link className="hover:text-primary" href="/industry">শিল্প</Link>
          <Link className="hover:text-primary" href="/sports">খেলা</Link>
          <Link className="hover:text-primary" href="/markets">বাজার</Link>
          {topCategories.map((category) => (
            <Link key={category.slug} className="hover:text-primary" href={`/category/${category.slug}`}>
              {category.nameBn}
            </Link>
          ))}
        </div>
      </nav>
      {breaking.length > 0 ? (
        <div className="border-t bg-primary text-primary-foreground">
          <div className="mx-auto flex max-w-[1180px] items-center gap-4 px-4 py-2 text-sm sm:px-6">
            <strong className="shrink-0 rounded-sm bg-primary-foreground px-2 py-1 text-xs text-primary">ব্রেকিং</strong>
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
