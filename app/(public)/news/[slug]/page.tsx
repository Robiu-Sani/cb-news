import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { NewsCard } from "@/components/public/news-card";
import { getPublishedNewsBySlug, incrementAndGetAdjacentNews } from "@/repositories/news";
import { connection } from "next/server";
import { AdvertisementSlot } from "@/components/public/advertisement-slot";
import { splitArticleHtmlAtMiddle } from "@/lib/advertisements/article-content";
import {
  fallbackWebsiteSettings,
  getPublicWebsiteSettings,
} from "@/lib/cms/settings";
import { getPublicBaseUrl, serializeJsonLd } from "@/lib/seo";
import { SavedNewsButton } from "@/components/public/saved-news-button";
import { ShareNewsButton } from "@/components/public/share-news-button";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedNewsBySlug(slug);
  if (!article) return {};
  let settings = fallbackWebsiteSettings;
  try {
    settings = await getPublicWebsiteSettings();
  } catch (error) {
    console.error("[seo] Unable to load news metadata defaults", error);
  }
  const title = article.seo?.title || article.titleBn || article.title;
  const description = article.seo?.description || article.description;
  const image = article.seo?.ogImage || article.featuredImage || settings.seoDefaults.ogImage;
  const canonical = article.seo?.canonicalUrl || `/news/${slug}`;
  return {
    title,
    description,
    keywords: article.seo?.keywords ?? [],
    alternates: { canonical },
    openGraph: {
      type: "article",
      title,
      description,
      url: canonical,
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt?.toISOString(),
      images: image ? [image] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : [],
    },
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
      ? (article.category as { _id?: unknown; slug?: string; name?: string; nameBn?: string })
      : null;
  const categoryId =
    populatedCategory?._id && typeof populatedCategory._id === "object" && "toString" in populatedCategory._id
      ? populatedCategory._id.toString()
      : undefined;
  const populatedAuthor =
    article.author && typeof article.author === "object"
      ? (article.author as { _id?: unknown; username?: string; displayName?: string })
      : null;
  const published = article.publishedAt
    ? new Intl.DateTimeFormat("bn-BD", { dateStyle: "long", timeStyle: "short" }).format(new Date(article.publishedAt))
    : "";
  const contentParts = splitArticleHtmlAtMiddle(article.content);
  const siteSettings = await (async () => {
    try {
      return await getPublicWebsiteSettings();
    } catch (error) {
      console.error("[seo] Unable to load NewsArticle publisher details", error);
      return fallbackWebsiteSettings;
    }
  })();
  const baseUrl = getPublicBaseUrl().toString().replace(/\/$/, "");
  const authorName =
    populatedAuthor?.displayName || siteSettings.siteName;
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.titleBn || article.title,
    description: article.description,
    image: article.featuredImage ? [article.featuredImage] : undefined,
    datePublished: article.publishedAt?.toISOString(),
    dateModified: article.updatedAt?.toISOString() ?? article.publishedAt?.toISOString(),
    author: { "@type": "Person", name: authorName },
    publisher: {
      "@type": "Organization",
      name: siteSettings.siteName,
      logo: {
        "@type": "ImageObject",
        url: new URL(siteSettings.logoUrl || "/app-logo.png", baseUrl).toString(),
      },
    },
    articleSection: populatedCategory?.nameBn ?? populatedCategory?.name,
    mainEntityOfPage: { "@type": "WebPage", "@id": `${baseUrl}/news/${slug}` },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
      ...(populatedCategory
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: populatedCategory.nameBn ?? populatedCategory.name,
              item: `${baseUrl}/category/${populatedCategory.slug}`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: article.titleBn ?? article.title,
              item: `${baseUrl}/news/${slug}`,
            },
          ]
        : [
            {
              "@type": "ListItem",
              position: 2,
              name: article.titleBn ?? article.title,
              item: `${baseUrl}/news/${slug}`,
            },
          ]),
    ],
  };

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }} />
      <nav className="mb-5 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/">প্রচ্ছদ</Link>
        {populatedCategory ? (
          <>
            <span> / </span>
            <Link href={`/category/${populatedCategory.slug}`}>{populatedCategory.nameBn ?? populatedCategory.name}</Link>
          </>
        ) : null}
      </nav>
      <AdvertisementSlot
        className="mb-6"
        categoryId={categoryId}
        pathname={`/news/${slug}`}
        placement="news-detail-top"
      />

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
        <div className="mt-4 flex flex-wrap gap-2">
          <SavedNewsButton
            article={{
              slug: article.slug,
              title: article.titleBn ?? article.title,
              imageUrl: article.featuredImage,
              publishedAt: article.publishedAt?.toISOString(),
            }}
          />
          <ShareNewsButton title={article.titleBn ?? article.title} />
        </div>
        {article.featuredImage ? (
          <figure className="relative mt-6 aspect-[16/9] overflow-hidden rounded">
            <Image src={article.featuredImage} alt={article.titleBn ?? article.title} fill priority sizes="(max-width: 820px) 100vw, 820px" className="object-cover" />
          </figure>
        ) : null}
        {contentParts ? (
          <>
            <div className="article-content mt-8 text-[17px] leading-8" dangerouslySetInnerHTML={{ __html: contentParts.before }} />
            <AdvertisementSlot
              className="my-8"
              categoryId={categoryId}
              pathname={`/news/${slug}`}
              placement="news-content-middle"
            />
            <div className="article-content text-[17px] leading-8" dangerouslySetInnerHTML={{ __html: contentParts.after }} />
          </>
        ) : (
          <>
            <div className="article-content mt-8 text-[17px] leading-8" dangerouslySetInnerHTML={{ __html: article.content }} />
            <AdvertisementSlot
              className="my-8"
              categoryId={categoryId}
              pathname={`/news/${slug}`}
              placement="news-content-middle"
            />
          </>
        )}

        {article.gallery.length ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {article.gallery.map((image) => (
              <div className="relative aspect-[4/3] overflow-hidden rounded" key={image}>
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
        <AdvertisementSlot
          className="my-8"
          categoryId={categoryId}
          pathname={`/news/${slug}`}
          placement="news-detail-bottom"
        />

        <div className="mt-8 grid gap-3 border-t pt-6 sm:grid-cols-2">
          {previous ? <Link className="rounded border p-4 hover:bg-secondary" href={`/news/${previous.slug}`}><span className="text-xs text-muted-foreground">পূর্ববর্তী</span><strong className="mt-1 block text-sm">{previous.titleBn ?? previous.title}</strong></Link> : null}
          {next ? <Link className="rounded border p-4 text-right hover:bg-secondary" href={`/news/${next.slug}`}><span className="text-xs text-muted-foreground">পরবর্তী</span><strong className="mt-1 block text-sm">{next.titleBn ?? next.title}</strong></Link> : null}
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
