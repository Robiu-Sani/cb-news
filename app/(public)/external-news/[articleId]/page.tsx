import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { SavedNewsButton } from "@/components/public/saved-news-button";
import { ShareNewsButton } from "@/components/public/share-news-button";
import { getExternalNewsArticle } from "@/repositories/external-news";

async function findArticle(articleId: string) {
  try {
    return await getExternalNewsArticle(decodeURIComponent(articleId));
  } catch (error) {
    if (error instanceof Error && error.name === "ApiError") return null;
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ articleId: string }>;
}): Promise<Metadata> {
  const { articleId } = await params;
  const article = await findArticle(articleId);
  if (!article) return {};
  const canonical = `/external-news/${encodeURIComponent(article.articleId)}`;
  const title = `${article.title} | বিশ্ব সংবাদ`;
  const description =
    article.description ?? `মূল প্রকাশক ${article.sourceName ?? ""}-এর সংবাদ।`;
  return {
    title,
    description,
    keywords: article.keywords,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title,
      description,
      url: canonical,
      publishedTime: article.pubDate ?? undefined,
      images: article.imageUrl ? [article.imageUrl] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: article.imageUrl ? [article.imageUrl] : [],
    },
  };
}

export default async function ExternalNewsDetailsPage({
  params,
}: {
  params: Promise<{ articleId: string }>;
}) {
  await connection();
  const { articleId } = await params;
  const article = await findArticle(articleId);
  if (!article) notFound();

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const canonical = `${baseUrl.replace(/\/$/, "")}/external-news/${encodeURIComponent(article.articleId)}`;
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.description ?? undefined,
    image: article.imageUrl ? [article.imageUrl] : undefined,
    datePublished: article.pubDate ?? undefined,
    author: article.creator.length
      ? article.creator.map((name) => ({ "@type": "Person", name }))
      : undefined,
    publisher: article.sourceName
      ? { "@type": "Organization", name: article.sourceName }
      : undefined,
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    isBasedOn: article.link,
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema).replace(/</g, "\\u003c") }} />
      <p className="text-xs font-bold tracking-[0.16em] text-primary">বিশ্ব সংবাদ</p>
      <h1 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">{article.title}</h1>
      {article.description ? (
        <p className="mt-5 text-lg leading-8 text-muted-foreground">{article.description}</p>
      ) : null}
      {article.imageUrl ? (
        // External provider thumbnails are publisher-hosted and are not rehosted.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={article.title}
          className="mt-6 max-h-[420px] w-full rounded object-cover"
          src={article.imageUrl}
        />
      ) : null}
      <dl className="mt-6 grid gap-3 rounded border p-4 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">উৎস</dt><dd className="mt-1 font-semibold">{article.sourceName ?? "অজানা"}</dd></div>
        {article.pubDate ? <div><dt className="text-muted-foreground">প্রকাশের সময়</dt><dd className="mt-1 font-semibold">{new Date(article.pubDate).toLocaleString("bn-BD")}</dd></div> : null}
      </dl>
      {article.category.length ? (
        <p className="mt-5 text-sm"><span className="text-muted-foreground">বিভাগ:</span> {article.category.join(", ")}</p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-2">
        <SavedNewsButton
          article={{
            slug: `external-${article.articleId}`,
            href: `/external-news/${encodeURIComponent(article.articleId)}`,
            title: article.title,
            imageUrl: article.imageUrl ?? "",
            publishedAt: article.pubDate ?? "",
          }}
        />
        <ShareNewsButton title={article.title} />
      </div>
      {article.keywords.length ? (
        <p className="mt-2 text-sm"><span className="text-muted-foreground">কীওয়ার্ড:</span> {article.keywords.join(", ")}</p>
      ) : null}
      <a
        className="mt-7 inline-flex h-11 items-center rounded bg-primary px-5 font-semibold text-primary-foreground"
        href={article.link}
        rel="noopener noreferrer"
        target="_blank"
      >
        মূল প্রকাশকের ওয়েবসাইটে পড়ুন
      </a>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        এই সংবাদটি মূল প্রকাশকের কাছ থেকে সংগৃহীত; এটি CB NEWS-এর নিজস্ব প্রতিবেদন নয়।
      </p>
    </main>
  );
}
