import { FinanceNewsList } from "@/components/public/finance-news-list";
import { getFinanceNews } from "@/lib/finance-news";

export async function FinanceNewsSection() {
  const items = await getFinanceNews();
  return (
    <section aria-labelledby="home-finance-title" className="mt-10 border-t border-border/70 pt-7">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[.18em] text-primary">বাজার ও অর্থনীতি</p>
          <h2 className="mt-1 text-2xl font-black" id="home-finance-title">অর্থনীতি সংবাদ</h2>
        </div>
        <span className="text-xs font-semibold text-muted-foreground">{items.length}টি প্রতিবেদন</span>
      </div>
      <FinanceNewsList compact items={items} />
    </section>
  );
}
