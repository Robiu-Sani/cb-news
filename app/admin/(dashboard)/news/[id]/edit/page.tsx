import Link from "next/link";
import { Types } from "mongoose";
import { notFound } from "next/navigation";

import { updateNews } from "@/app/admin/news-actions";
import { NewsEditorForm } from "@/components/admin/news-editor-form";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { hasPermission, type UserRole } from "@/lib/permissions";
import { Category } from "@/models/category";
import { News } from "@/models/news";

export default async function EditNewsPage({ params }: { params: Promise<{ id: string }> }) {
  const { dbUser } = await requirePermission("news.edit");
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) notFound();
  await connectToDatabase();
  const story = await News.findOne({ _id: id, deletedAt: null }).lean().exec();
  if (!story) notFound();
  const categories = await Category.find({
    deletedAt: null,
    $or: [{ isActive: true }, { _id: story.category }],
  }).select("name nameBn").sort({ order: 1, name: 1 }).lean().exec();

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 pb-10">
      <header><Link href={`/admin/news/${story._id.toString()}`} className="text-sm font-semibold text-primary hover:underline">← Story details</Link><p className="mt-5 text-xs font-bold uppercase tracking-[.18em] text-primary">News desk</p><h1 className="mt-2 text-3xl font-black">Edit story</h1><p className="mt-2 text-sm text-muted-foreground">Update the article, its featured image, or publishing details.</p></header>
      <NewsEditorForm
        action={updateNews.bind(null, story._id.toString())}
        categories={categories.map((item) => ({ id: item._id.toString(), label: `${item.nameBn} · ${item.name}` }))}
        initial={{
          title: story.title,
          titleBn: story.titleBn,
          slug: story.slug,
          description: story.description,
          content: story.content,
          featuredImage: story.featuredImage,
          gallery: story.gallery,
          category: story.category.toString(),
          tags: story.tags,
          status: story.status,
          isBreaking: story.isBreaking,
          isTrending: story.isTrending,
          isVerified: story.isVerified,
          language: story.language,
          publishedAt: story.publishedAt,
          expiresAt: story.expiresAt,
          seo: story.seo,
        }}
        canPublish={hasPermission(dbUser.role as UserRole, "news.publish")}
        submitLabel="Save changes"
      />
    </main>
  );
}
