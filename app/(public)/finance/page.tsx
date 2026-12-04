import type { Metadata } from "next";
import { connection } from "next/server";
import { FinanceNewsList } from "@/components/public/finance-news-list";
import { getFinanceNews } from "@/lib/finance-news";

export const metadata: Metadata = {
  title: "অর্থনীতি সংবাদ",
  description: "বাজার, বিনিয়োগ, ব্যাংকিং ও প্রযুক্তি খাতের সাম্প্রতিক অর্থনীতি সংবাদ।",
};
export const instant = false;

export default async function FinancePage() {
  await connection();
  const items = await getFinanceNews();
  return (
    <main className="mx-auto min-h-screen max-w-[1180px] px-4 py-8 pb-16 sm:px-6">
      <header className="mb-8 border-b border-border/70 pb-6">
        <p className="text-xs font-black uppercase tracking-[.2em] text-primary">বাজার · বিনিয়োগ · ব্যাংকিং</p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">অর্থনীতি সংবাদ</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">আন্তর্জাতিক বাজার ও আর্থিক খাতের সর্বশেষ প্রতিবেদন এক জায়গায়।</p>
      </header>
      <p className="mb-2 text-xs font-bold text-muted-foreground">মোট {items.length}টি সংবাদ</p>
      <FinanceNewsList items={items} />
    </main>
  );
}
