import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, FilePlus2, Newspaper, Printer } from "lucide-react";

import { archiveNews, setHomepageLead, setNewsStatus } from "@/app/admin/news-actions";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { hasPermission, type Permission, type UserRole } from "@/lib/permissions";
import { News } from "@/models/news";

export default async function NewsManagementPage() {
  const { dbUser } = await requirePermission("news.create");
  await connectToDatabase();
  const stories = await News.find({ deletedAt: null })
    .select("title titleBn slug description featuredImage category isFeatured status publishedAt createdAt views")
    .sort({ createdAt: -1, _id: -1 })
    .lean()
    .exec();
  const can = (permission: Permission) => hasPermission(dbUser.role as UserRole, permission);
  const publishedCount = stories.filter((story) => story.status === "published").length;
  const draftCount = stories.filter((story) => story.status === "draft").length;

  return (
    <section className="mx-auto w-full max-w-7xl space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border bg-gradient-to-r from-primary/10 via-card to-card p-6 sm:p-8">
        <div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Newsroom workspace</p><h1 className="mt-2 text-3xl font-black">All news</h1><p className="mt-2 text-sm text-muted-foreground">Review, edit, publish, and print your newsroom stories.</p></div>
        {can("news.create") ? <Link className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:shadow-md" href="/admin/news/create"><FilePlus2 size={17} /> Add news</Link> : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label="All stories" value={stories.length} icon={<Newspaper size={18} />} />
        <SummaryCard label="Published" value={publishedCount} tone="green" />
        <SummaryCard label="Drafts" value={draftCount} tone="amber" />
      </div>

      {stories.length ? <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="hidden grid-cols-[minmax(0,1fr)_130px_160px] gap-4 border-b bg-secondary/50 px-5 py-3 text-xs font-bold uppercase tracking-wide text-muted-foreground md:grid"><span>Story</span><span>Status</span><span className="text-right">Manage</span></div>
        {stories.map((story) => <article key={story._id.toString()} className="grid gap-4 border-b p-4 last:border-0 sm:p-5 md:grid-cols-[minmax(0,1fr)_130px_160px] md:items-center">
          <div className="flex min-w-0 items-center gap-4">
            {story.featuredImage ? <div className="relative size-[76px] shrink-0 overflow-hidden rounded-xl bg-secondary"><Image src={story.featuredImage} alt="" fill sizes="76px" className="object-cover" unoptimized /></div> : <div className="grid size-[76px] shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Newspaper size={23} /></div>}
            <div className="min-w-0"><Link href={`/admin/news/${story._id.toString()}`} className="line-clamp-2 font-bold hover:text-primary">{story.titleBn || story.title}</Link><p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{story.description}</p><p className="mt-1 truncate text-[11px] text-muted-foreground">/news/{story.slug}{story.isFeatured ? " · Homepage lead" : ""}</p></div>
          </div>
          <div><span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${story.status === "published" ? "bg-emerald-500/10 text-emerald-700" : story.status === "draft" ? "bg-amber-500/10 text-amber-700" : "bg-secondary text-muted-foreground"}`}>{story.status}</span><p className="mt-1 text-[11px] text-muted-foreground">{story.publishedAt ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(story.publishedAt)) : "Not published"}</p></div>
          <div className="flex flex-wrap gap-2 md:justify-end">
            <Link title="View details" aria-label={`View details: ${story.title}`} className="grid size-9 place-items-center rounded-lg border hover:bg-secondary" href={`/admin/news/${story._id.toString()}`}><ArrowUpRight size={16} /></Link>
            {can("news.edit") ? <Link title="Edit story" aria-label={`Edit: ${story.title}`} className="grid size-9 place-items-center rounded-lg border text-sm font-bold hover:bg-secondary" href={`/admin/news/${story._id.toString()}/edit`}>✎</Link> : null}
            {can("news.publish") && story.status !== "published" ? <form action={setNewsStatus.bind(null, story._id.toString(), "published")}><button title="Publish" className="h-9 rounded-lg border px-3 text-xs font-bold hover:bg-secondary">Publish</button></form> : null}
            {can("news.edit") && story.status === "published" && !story.isFeatured ? <form action={setHomepageLead.bind(null, story._id.toString())}><button title="Set as homepage lead" className="h-9 rounded-lg border px-3 text-xs font-bold hover:bg-secondary">Lead</button></form> : null}
            {can("news.delete") ? <form action={archiveNews.bind(null, story._id.toString())}><ConfirmSubmitButton label="Delete" className="h-9 rounded-lg border border-destructive/30 px-3 text-xs font-bold text-destructive hover:bg-destructive/5" /></form> : null}
            <Link title="Print story" aria-label={`Print: ${story.title}`} className="grid size-9 place-items-center rounded-lg border hover:bg-secondary" href={`/admin/news/${story._id.toString()}?print=1`}><Printer size={15} /></Link>
          </div>
        </article>)}
      </div> : <div className="rounded-2xl border border-dashed bg-card p-12 text-center"><Newspaper className="mx-auto text-muted-foreground" size={30} /><h2 className="mt-3 text-lg font-bold">No stories yet</h2><p className="mt-1 text-sm text-muted-foreground">Create your first story to start filling the newsroom.</p><Link className="mt-5 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground" href="/admin/news/create">Add news</Link></div>}
    </section>
  );
}

function SummaryCard({ label, value, icon, tone = "blue" }: { label: string; value: number; icon?: React.ReactNode; tone?: "blue" | "green" | "amber" }) {
  const color = tone === "green" ? "bg-emerald-500/10 text-emerald-700" : tone === "amber" ? "bg-amber-500/10 text-amber-700" : "bg-primary/10 text-primary";
  return <article className="flex items-center gap-3 rounded-2xl border bg-card p-4"><span className={`grid size-10 place-items-center rounded-xl ${color}`}>{icon ?? <Newspaper size={18} />}</span><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-black">{value.toLocaleString("en-US")}</p></div></article>;
}
