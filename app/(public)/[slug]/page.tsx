import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { connectToDatabase } from "@/lib/mongodb";
import { PageContent } from "@/models/page-content";

export const instant = false;

const allowedSlugs = new Set(["about", "contact", "privacy-policy", "terms"]);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!allowedSlugs.has(slug)) return {};
  await connectToDatabase();
  const page = await PageContent.findOne({
    slug,
    status: "published",
    deletedAt: null,
  }).lean().exec();
  if (!page) return { title: slug };
  return {
    title: page.seo?.title || page.titleBn || page.title,
    description: page.seo?.description,
  };
}

export default async function StaticPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!allowedSlugs.has(slug)) notFound();
  await connectToDatabase();
  const page = await PageContent.findOne({
    slug,
    status: "published",
    deletedAt: null,
  }).lean().exec();
  if (!page) notFound();

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-black">{page.titleBn ?? page.title}</h1>
      <article
        className="article-content mt-7 text-[16px] leading-8"
        dangerouslySetInnerHTML={{ __html: page.content }}
      />
    </main>
  );
}
