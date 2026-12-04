import Link from "next/link";

import { AdvertisementImageUpload } from "@/components/admin/advertisement-image-upload";
import { RichTextEditor } from "@/components/admin/rich-text-editor";

type NewsCategoryOption = { id: string; label: string };
type NewsEditorValue = {
  title?: string;
  titleBn?: string;
  slug?: string;
  description?: string;
  content?: string;
  featuredImage?: string;
  gallery?: string[];
  category?: string;
  tags?: string[];
  status?: string;
  isBreaking?: boolean;
  isTrending?: boolean;
  isVerified?: boolean;
  language?: "bn" | "en";
  publishedAt?: Date | string;
  expiresAt?: Date | string;
  seo?: { title?: string; description?: string; keywords?: string[]; canonicalUrl?: string; ogImage?: string };
};

const inputClass = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const textClass = "mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

export function NewsEditorForm({
  action,
  categories,
  initial,
  canPublish,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  categories: NewsCategoryOption[];
  initial?: NewsEditorValue;
  canPublish: boolean;
  submitLabel: string;
}) {
  const dateInput = (value?: Date | string) => value ? new Date(value).toISOString().slice(0, 16) : "";
  return (
    <form action={action} className="space-y-6">
      <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-black">Story details</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Headline (English)<input className={inputClass} name="title" defaultValue={initial?.title ?? ""} maxLength={220} required /></label>
          <label className="text-sm font-semibold">Headline (Bangla)<input className={inputClass} name="titleBn" defaultValue={initial?.titleBn ?? ""} maxLength={240} /></label>
          <label className="text-sm font-semibold">URL slug<input className={inputClass} name="slug" defaultValue={initial?.slug ?? ""} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="example-news-title" required /></label>
          <label className="text-sm font-semibold">Category<select className={inputClass} name="category" defaultValue={initial?.category ?? ""} required><option value="" disabled>Select a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label>
          <label className="text-sm font-semibold sm:col-span-2">Short description<textarea className={`${textClass} min-h-24`} name="description" defaultValue={initial?.description ?? ""} maxLength={600} required /></label>
          <label className="text-sm font-semibold sm:col-span-2">Article content<RichTextEditor name="content" defaultValue={initial?.content ?? "<p></p>"} /></label>
          <div className="text-sm font-semibold sm:col-span-2">Featured image<AdvertisementImageUpload fieldName="featuredImage" imageLabel="Upload a featured news image" initialUrl={initial?.featuredImage ?? ""} /></div>
          <label className="text-sm font-semibold sm:col-span-2">Additional image URLs <span className="font-normal text-muted-foreground">(one per line)</span><textarea className={`${textClass} min-h-20`} name="gallery" defaultValue={initial?.gallery?.join("\n") ?? ""} /></label>
          <label className="text-sm font-semibold sm:col-span-2">Tags <span className="font-normal text-muted-foreground">(comma separated)</span><input className={inputClass} name="tags" defaultValue={initial?.tags?.join(", ") ?? ""} placeholder="sports, cricket" /></label>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-black">Publishing</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Status<select className={inputClass} name="status" defaultValue={initial?.status ?? "draft"}><option value="draft">Draft</option><option value="pending">Pending review</option>{canPublish ? <option value="published">Published</option> : null}<option value="rejected">Rejected</option><option value="archived">Archived</option></select></label>
          <label className="text-sm font-semibold">Language<select className={inputClass} name="language" defaultValue={initial?.language ?? "bn"}><option value="bn">Bangla</option><option value="en">English</option></select></label>
          <label className="text-sm font-semibold">Publish date<input className={inputClass} name="publishedAt" type="datetime-local" defaultValue={dateInput(initial?.publishedAt)} /></label>
          <label className="text-sm font-semibold">Expiry date<input className={inputClass} name="expiresAt" type="datetime-local" defaultValue={dateInput(initial?.expiresAt)} /></label>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 border-t pt-4">
          {[["isBreaking", "Breaking news", initial?.isBreaking], ["isTrending", "Trending", initial?.isTrending], ["isVerified", "Verified", initial?.isVerified]].map(([name, label, checked]) => <label key={String(name)} className="flex items-center gap-2 text-sm"><input className="size-4 accent-primary" type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} />{String(label)}</label>)}
        </div>
      </section>

      <details className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <summary className="cursor-pointer font-bold">Search and social preview settings</summary>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">SEO title<input className={inputClass} name="seoTitle" defaultValue={initial?.seo?.title ?? ""} maxLength={70} /></label>
          <label className="text-sm font-semibold">SEO description<input className={inputClass} name="seoDescription" defaultValue={initial?.seo?.description ?? ""} maxLength={200} /></label>
          <label className="text-sm font-semibold sm:col-span-2">SEO keywords<input className={inputClass} name="seoKeywords" defaultValue={initial?.seo?.keywords?.join(", ") ?? ""} /></label>
          <label className="text-sm font-semibold">Canonical URL<input className={inputClass} name="seoCanonical" type="url" defaultValue={initial?.seo?.canonicalUrl ?? ""} /></label>
          <label className="text-sm font-semibold">Social preview image URL<input className={inputClass} name="seoOgImage" type="url" defaultValue={initial?.seo?.ogImage ?? ""} /></label>
        </div>
      </details>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-background/95 p-3 shadow-lg backdrop-blur">
        <Link href="/admin/news" className="rounded-xl border px-4 py-2.5 text-sm font-semibold hover:bg-secondary">Cancel</Link>
        <button className="rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground shadow-sm hover:opacity-90" type="submit">{submitLabel}</button>
      </div>
    </form>
  );
}
