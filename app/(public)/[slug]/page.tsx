import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { connection } from "next/server";

import { connectToDatabase } from "@/lib/mongodb";
import { PageContent } from "@/models/page-content";
import { ContactForm } from "@/components/public/contact-form";
import {
  ensureBuiltInPages,
  fallbackWebsiteSettings,
  getPublicWebsiteSettings,
  isBuiltInPageSlug,
} from "@/lib/cms/settings";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";
import { getPublicBaseUrl } from "@/lib/seo";

export const instant = false;

const getPublishedPage = cache(async (slug: string) => {
  await connection();
  await connectToDatabase();
  if (isBuiltInPageSlug(slug)) await ensureBuiltInPages();
  return PageContent.findOne({
    slug,
    status: "published",
    deletedAt: null,
  })
    .lean()
    .exec();
});

async function loadSettings() {
  try {
    return await getPublicWebsiteSettings();
  } catch (error) {
    console.error("[cms] Unable to load website settings for a CMS page", error);
    return fallbackWebsiteSettings;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPublishedPage(slug);
  if (!page) return { robots: { index: false, follow: false } };
  const settings = await loadSettings();
  const title =
    page.seo?.title ||
    (settings.defaultLanguage === "bn"
      ? page.titleBn || page.title
      : page.titleEn || page.title);
  const description = page.seo?.description || settings.description;
  const image = page.seo?.ogImage || page.featuredImage || settings.logoUrl;
  return {
    title,
    description,
    keywords: page.seo?.keywords ?? [],
    alternates: { canonical: page.seo?.canonicalUrl || `/${slug}` },
    openGraph: {
      type: "website",
      title,
      description,
      url: page.seo?.canonicalUrl || `/${slug}`,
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

export default async function CmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const page = await getPublishedPage(slug);
  if (!page) notFound();
  const settings = slug === "contact" ? await loadSettings() : null;
  const title =
    settings?.defaultLanguage === "en"
      ? page.titleEn || page.title
      : page.titleBn || page.title;
  const baseUrl = getPublicBaseUrl().toString();
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: title,
        item: `${baseUrl.replace(/\/$/, "")}/${slug}`,
      },
    ],
  };
  const updatedAt = page.updatedAt ?? page.createdAt;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c"),
        }}
      />
      <h1 className="text-3xl font-black">{title}</h1>
      {page.featuredImage ? (
        <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded">
          <Image
            src={page.featuredImage}
            alt={title}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
          />
        </div>
      ) : null}
      <article
        className="article-content mt-7 text-[16px] leading-8"
        dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(page.content) }}
      />
      {page.gallery.length ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {page.gallery.map((image) => (
            <div className="relative aspect-[4/3] overflow-hidden rounded" key={image}>
              <Image src={image} alt="" fill sizes="(max-width: 640px) 100vw, 50vw" className="object-cover" />
            </div>
          ))}
        </div>
      ) : null}
      {updatedAt ? (
        <p className="mt-8 text-xs text-muted-foreground">
          Updated <time dateTime={new Date(updatedAt).toISOString()}>{new Date(updatedAt).toLocaleDateString()}</time>
        </p>
      ) : null}
      {slug === "contact" && settings ? (
        <section className="mt-8 space-y-3 rounded border bg-card p-5 text-sm">
          {settings.contactAddress ? <p><strong>Address:</strong> {settings.contactAddress}</p> : null}
          {settings.contactPhone ? <p><strong>Phone:</strong> <a className="text-primary underline" href={`tel:${settings.contactPhone}`}>{settings.contactPhone}</a></p> : null}
          {settings.contactEmail ? <p><strong>Email:</strong> <a className="text-primary underline" href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a></p> : null}
          {settings.officeHours ? <p><strong>Office hours:</strong> {settings.officeHours}</p> : null}
          {settings.mapUrl ? <a className="text-primary underline" href={settings.mapUrl} target="_blank" rel="noopener noreferrer">Open map</a> : null}
          <ContactForm />
        </section>
      ) : null}
    </main>
  );
}
