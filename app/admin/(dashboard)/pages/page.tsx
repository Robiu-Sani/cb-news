import Link from "next/link";
import { Types } from "mongoose";
import { notFound } from "next/navigation";

import { archivePageContent, savePageContent } from "@/app/admin/cms-actions";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { ensureBuiltInPages } from "@/lib/cms/settings";
import { PageContent } from "@/models/page-content";

const inputClass = "mt-1 h-10 w-full rounded border bg-background px-3 text-sm";
const textClass = "mt-1 w-full rounded border bg-background px-3 py-2 text-sm";

export default async function PagesAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  await requirePermission("page.manage");
  await ensureBuiltInPages();
  await connectToDatabase();
  const { edit } = await searchParams;
  if (edit && !Types.ObjectId.isValid(edit)) notFound();
  const [pages, selected] = await Promise.all([
    PageContent.find({ deletedAt: null }).sort({ isSystem: -1, slug: 1 }).lean().exec(),
    edit
      ? PageContent.findOne({ _id: edit, deletedAt: null }).lean().exec()
      : Promise.resolve(null),
  ]);
  if (edit && !selected) notFound();

  return (
    <section className="mx-auto w-full max-w-6xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-primary">CONTENT MANAGEMENT</p>
          <h1 className="mt-2 text-3xl font-semibold">Pages</h1>
          <p className="mt-2 text-sm text-muted-foreground">Edit built-in policy pages or create custom pages. Drafts never appear publicly.</p>
        </div>
        <Link className="h-10 rounded border px-4 py-2 text-sm font-semibold" href="/admin/pages">New page</Link>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,1fr)]">
        <div className="space-y-3">
          {pages.map((page) => (
            <article className="flex flex-wrap items-center justify-between gap-3 rounded border bg-card p-4" key={page._id.toString()}>
              <div>
                <p className="font-semibold">{page.titleBn || page.titleEn || page.title}</p>
                <p className="text-xs text-muted-foreground">/{page.slug} · {page.status}{page.isSystem ? " · built-in" : ""}</p>
              </div>
              <div className="flex items-center gap-3">
                {page.status === "published" ? <Link className="text-sm text-primary underline" href={`/${page.slug}`}>View</Link> : null}
                <Link className="rounded border px-3 py-2 text-sm" href={`/admin/pages?edit=${page._id.toString()}`}>Edit</Link>
                {!page.isSystem ? (
                  <form action={archivePageContent}>
                    <input name="id" type="hidden" value={page._id.toString()} />
                    <button className="rounded border px-3 py-2 text-sm text-destructive" type="submit">Archive</button>
                  </form>
                ) : null}
              </div>
            </article>
          ))}
        </div>

        <form action={savePageContent} className="h-fit space-y-4 rounded border bg-card p-5">
          <h2 className="text-xl font-semibold">{selected ? "Edit page" : "Create page"}</h2>
          {selected ? <input name="id" type="hidden" value={selected._id.toString()} /> : null}
          <label className="block text-sm">Slug<input className={inputClass} name="slug" defaultValue={selected?.slug ?? ""} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={120} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Bengali title<input className={inputClass} name="titleBn" defaultValue={selected?.titleBn ?? ""} maxLength={180} /></label>
            <label className="text-sm">English title<input className={inputClass} name="titleEn" defaultValue={selected?.titleEn ?? selected?.title ?? ""} maxLength={160} /></label>
          </div>
          <label className="block text-sm">Featured image URL<input className={inputClass} name="featuredImage" type="url" defaultValue={selected?.featuredImage ?? ""} /></label>
          <label className="block text-sm">Additional image URLs (one per line)<textarea className={textClass} name="gallery" rows={3} defaultValue={selected?.gallery.join("\n") ?? ""} /></label>
          <label className="block text-sm">Page content<RichTextEditor name="content" defaultValue={selected?.content ?? "<p></p>"} /></label>
          <label className="block text-sm">Publication status<select className={inputClass} name="status" defaultValue={selected?.status ?? "draft"}><option value="draft">Draft</option><option value="published">Published</option></select></label>
          <fieldset className="space-y-3 border-t pt-4">
            <legend className="font-semibold">SEO</legend>
            <label className="block text-sm">SEO title<input className={inputClass} name="seoTitle" defaultValue={selected?.seo?.title ?? ""} maxLength={70} /></label>
            <label className="block text-sm">SEO description<textarea className={textClass} name="seoDescription" rows={2} defaultValue={selected?.seo?.description ?? ""} maxLength={200} /></label>
            <label className="block text-sm">Keywords (comma separated)<input className={inputClass} name="seoKeywords" defaultValue={selected?.seo?.keywords.join(", ") ?? ""} /></label>
            <label className="block text-sm">Canonical URL<input className={inputClass} name="seoCanonicalUrl" type="url" defaultValue={selected?.seo?.canonicalUrl ?? ""} /></label>
            <label className="block text-sm">Open Graph image URL<input className={inputClass} name="seoOgImage" type="url" defaultValue={selected?.seo?.ogImage ?? ""} /></label>
          </fieldset>
          <button className="h-10 w-full rounded bg-primary px-4 text-sm font-semibold text-primary-foreground" type="submit">Save page</button>
        </form>
      </div>
    </section>
  );
}
