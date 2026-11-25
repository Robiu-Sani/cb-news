import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { NewsCard } from "@/components/public/news-card";
import { getPublishedNewsBySlug, incrementAndGetAdjacentNews } from "@/repositories/news";
import { toggleBookmark } from "@/app/(public)/bookmarks/actions";
import { connection } from "next/server";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedNewsBySlug(slug);
  if (!article) return {};
  return {
    title: article.seo?.title || article.titleBn || article.title,
    description: article.seo?.description || article.description,
    openGraph: article.featuredImage
      ? { images: [article.featuredImage] }
      : undefined,
  };
}

export default async function NewsDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const data = await incrementAndGetAdjacentNews(slug);
  if (!data) notFound();

  const { article, previous, next, related } = data;
  const populatedCategory =
    article.category && typeof article.category === "object"
      ? (article.category as { slug?: string; name?: string; nameBn?: string })
      : null;
  const populatedAuthor =
    article.author && typeof article.author === "object"
      ? (article.author as { _id?: unknown; username?: string; displayName?: string })
      : null;
  const published = article.publishedAt
    ? new Intl.DateTimeFormat("bn-BD", { dateStyle: "long", timeStyle: "short" }).format(new Date(article.publishedAt))
    : "";

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <nav className="mb-5 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/">প্রচ্ছদ</Link>
        {populatedCategory ? (
          <>
            <span> / </span>
            <Link href={`/category/${populatedCategory.slug}`}>{populatedCategory.nameBn ?? populatedCategory.name}</Link>
          </>
        ) : null}
      </nav>

      <article className="mx-auto max-w-[820px]">
        <h1 className="text-3xl font-black leading-[1.18] sm:text-5xl">{article.titleBn ?? article.title}</h1>
        <p className="mt-5 text-lg leading-8 text-muted-foreground">{article.description}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-y py-4 text-sm text-muted-foreground">
          {populatedAuthor ? (
            <Link className="font-bold text-foreground" href={`/author/${populatedAuthor.username ?? String(populatedAuthor._id ?? "")}`}>
              {populatedAuthor.displayName}
            </Link>
          ) : null}
          {published ? <time>{published}</time> : null}
          <span>· {article.views.toLocaleString("bn-BD")} বার পঠিত</span>
        </div>
        <form action={toggleBookmark.bind(null, slug)} className="mt-4">
          <button
            className="h-10 rounded-lg border px-4 text-sm font-bold hover:bg-secondary"
            type="submit"
          >
            বুকমার্ক
          </button>
        </form>
        {article.featuredImage ? (
          <figure className="relative mt-6 aspect-[16/9] overflow-hidden rounded-xl">
            <Image src={article.featuredImage} alt={article.titleBn ?? article.title} fill priority sizes="(max-width: 820px) 100vw, 820px" className="object-cover" />
          </figure>
        ) : null}
        <div className="article-content mt-8 text-[17px] leading-8" dangerouslySetInnerHTML={{ __html: article.content }} />

        {article.gallery.length ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {article.gallery.map((image) => (
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg" key={image}>
                <Image src={image} alt="" fill sizes="(max-width: 640px) 100vw, 50vw" className="object-cover" />
              </div>
            ))}
          </div>
        ) : null}

        {article.sourceType === "external" ? (
          <p className="mt-8 border-l-4 border-primary pl-4 text-sm text-muted-foreground">
            উৎস: {article.sourceName}
            {article.originalUrl ? <> · <a className="font-bold text-primary" href={article.originalUrl} target="_blank" rel="noreferrer">মূল সংবাদ</a></> : null}
          </p>
        ) : null}

        <div className="mt-8 grid gap-3 border-t pt-6 sm:grid-cols-2">
          {previous ? <Link className="rounded-lg border p-4 hover:bg-secondary" href={`/news/${previous.slug}`}><span className="text-xs text-muted-foreground">পূর্ববর্তী</span><strong className="mt-1 block text-sm">{previous.titleBn ?? previous.title}</strong></Link> : null}
          {next ? <Link className="rounded-lg border p-4 text-right hover:bg-secondary" href={`/news/${next.slug}`}><span className="text-xs text-muted-foreground">পরবর্তী</span><strong className="mt-1 block text-sm">{next.titleBn ?? next.title}</strong></Link> : null}
        </div>
      </article>

      {related.length ? (
        <section className="mt-14">
          <h2 className="mb-5 border-b-2 border-primary pb-3 text-xl font-black">সম্পর্কিত সংবাদ</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => <NewsCard key={item.slug} item={item} featured />)}
          </div>
        </section>
      ) : null}
    </main>
  );
}
