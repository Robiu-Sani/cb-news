import Image from "next/image";
import Link from "next/link";
import { Types } from "mongoose";
import { notFound } from "next/navigation";

import { archiveNews } from "@/app/admin/news-actions";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { NewsPrintButton } from "@/components/admin/news-print-button";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";
import { hasPermission, type Permission, type UserRole } from "@/lib/permissions";
import { Category } from "@/models/category";
import { News } from "@/models/news";

export default async function NewsDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string }>;
}) {
  const { dbUser } = await requirePermission("news.create");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!Types.ObjectId.isValid(id)) notFound();
  await connectToDatabase();
  const story = await News.findOne({ _id: id, deletedAt: null }).lean().exec();
  if (!story) notFound();
  const category = await Category.findById(story.category).select("name nameBn slug").lean().exec();
  const can = (permission: Permission) => hasPermission(dbUser.role as UserRole, permission);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 pb-12">
      <div className="news-print-hide flex flex-wrap items-center justify-between gap-3"><Link href="/admin/news" className="text-sm font-semibold text-primary hover:underline">← All news</Link><div className="flex flex-wrap gap-2"><NewsPrintButton autoPrint={query.print === "1"} />{can("news.edit") ? <Link className="inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground" href={`/admin/news/${story._id.toString()}/edit`}>Edit story</Link> : null}{can("news.delete") ? <form action={archiveNews.bind(null, story._id.toString())}><ConfirmSubmitButton label="Delete" className="h-10 rounded-xl border border-destructive/30 px-4 text-sm font-bold text-destructive hover:bg-destructive/5" /></form> : null}</div></div>

      <article id="news-print-sheet" className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        {story.featuredImage ? <div className="relative aspect-[16/8] w-full bg-secondary"><Image src={story.featuredImage} alt={story.titleBn || story.title} fill sizes="(max-width: 768px) 100vw, 900px" className="object-cover" unoptimized /></div> : null}
        <div className="p-6 sm:p-10">
          <div className="mb-5 flex flex-wrap items-center gap-2 text-xs"><span className={`rounded-full px-3 py-1 font-bold capitalize ${story.status === "published" ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"}`}>{story.status}</span>{category ? <Link className="rounded-full bg-primary/10 px-3 py-1 font-bold text-primary" href={`/category/${category.slug}`}>{category.nameBn || category.name}</Link> : null}{story.isBreaking ? <span className="rounded-full bg-red-500/10 px-3 py-1 font-bold text-red-700">Breaking</span> : null}</div>
          <h1 className="text-3xl font-black leading-tight sm:text-5xl">{story.titleBn || story.title}</h1>
          {story.titleBn && story.title !== story.titleBn ? <p className="mt-2 text-lg text-muted-foreground">{story.title}</p> : null}
          <p className="mt-5 max-w-3xl text-base leading-7 text-muted-foreground">{story.description}</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-y py-3 text-xs text-muted-foreground"><span>Slug: /news/{story.slug}</span><span>Created: {formatDate(story.createdAt)}</span><span>Published: {formatDate(story.publishedAt)}</span><span>Views: {(story.views ?? 0).toLocaleString("en-US")}</span></div>
          <div className="article-content mt-8 text-base leading-8" dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(story.content) }} />
          {story.gallery.length ? <section className="news-print-hide mt-10 border-t pt-6"><h2 className="font-bold">Gallery</h2><div className="mt-3 grid gap-3 sm:grid-cols-2">{story.gallery.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer" className="break-all rounded-xl border p-3 text-sm text-primary underline">{url}</a>)}</div></section> : null}
          {story.tags.length ? <p className="mt-8 border-t pt-4 text-sm text-muted-foreground">Tags: {story.tags.join(", ")}</p> : null}
        </div>
      </article>
      {story.status === "published" ? <div className="news-print-hide"><Link href={`/news/${story.slug}`} target="_blank" className="text-sm font-semibold text-primary underline">Open public story ↗</Link></div> : null}
    </main>
  );
}

function formatDate(value?: Date | string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}
