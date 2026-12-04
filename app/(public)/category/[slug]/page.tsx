import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { NewsCard } from "@/components/public/news-card";
import { SectionHeading } from "@/components/public/section-heading";
import { AdvertisementSlot } from "@/components/public/advertisement-slot";
import { listNewsByCategorySlug } from "@/repositories/news";
import { connection } from "next/server";
import { getPublicBaseUrl } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const { category } = await listNewsByCategorySlug(slug, 1);
  if (!category) return { robots: { index: false, follow: false } };
  const title = category.seo?.title || category.nameBn || category.name;
  const description =
    category.seo?.description ||
    category.description ||
    `${category.nameBn || category.name} বিভাগে সর্বশেষ সংবাদ।`;
  const canonical = category.seo?.canonicalUrl || `/category/${slug}`;
  const image = category.seo?.ogImage || category.image;
  return {
    title,
    description,
    keywords: category.seo?.keywords ?? [],
    alternates: { canonical },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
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

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const { category, items } = await listNewsByCategorySlug(slug, 30);
  if (!category) notFound();
  const baseUrl = getPublicBaseUrl().toString().replace(/\/$/, "");
  const categoryTitle = category.nameBn || category.name;
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: categoryTitle,
        item: `${baseUrl}/category/${slug}`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, "\\u003c") }} />
      <SectionHeading title={category.nameBn ?? category.name} />
      <AdvertisementSlot
        className="my-6"
        categoryId={category._id.toString()}
        pathname={`/category/${slug}`}
        placement="category-top"
      />
      {items.length ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="grid content-start gap-5 sm:grid-cols-2">
            {items.map((item) => <NewsCard key={item.slug} item={item} featured />)}
          </div>
          <aside className="hidden lg:block">
            <AdvertisementSlot
              categoryId={category._id.toString()}
              pathname={`/category/${slug}`}
              placement="category-sidebar"
            />
          </aside>
        </div>
      ) : <p className="py-20 text-center text-sm text-muted-foreground">এই বিভাগে এখনও সংবাদ নেই।</p>}
    </main>
  );
}
