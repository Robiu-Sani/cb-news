import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { NewsCard } from "@/components/public/news-card";
import { connectToDatabase } from "@/lib/mongodb";
import { News } from "@/models/news";
import { User } from "@/models/user";
import { connection } from "next/server";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  await connectToDatabase();
  const author = await User.findOne({ $or: [{ username: id }, { clerkId: id }] }).select("displayName").lean().exec();
  return { title: author?.displayName ?? "লেখক" };
}

export default async function AuthorPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  await connectToDatabase();
  const author = await User.findOne({ $or: [{ username: id }, { clerkId: id }] }).lean().exec();
  if (!author) notFound();
  const items = await News.find({
    author: author._id,
    status: "published",
    deletedAt: null,
  })
    .select("title titleBn slug description featuredImage category publishedAt views")
    .populate({ path: "category", select: "name nameBn slug" })
    .sort({ publishedAt: -1 })
    .limit(30)
    .lean()
    .exec();

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <div className="mb-8 border-b-2 border-primary pb-5">
        <h1 className="text-3xl font-black">{author.displayName}</h1>
        {author.username ? <p className="mt-2 text-sm text-muted-foreground">@{author.username}</p> : null}
      </div>
      {items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <NewsCard key={item.slug} item={item} featured />)}
        </div>
      ) : <p className="py-20 text-center text-sm text-muted-foreground">এই লেখকের প্রকাশিত সংবাদ নেই।</p>}
    </main>
  );
}
