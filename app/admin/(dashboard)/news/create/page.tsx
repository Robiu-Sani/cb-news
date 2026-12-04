import Link from "next/link";

import { createNews } from "@/app/admin/news-actions";
import { NewsEditorForm } from "@/components/admin/news-editor-form";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { hasPermission, type UserRole } from "@/lib/permissions";
import { Category } from "@/models/category";

export default async function CreateNewsPage() {
  const { dbUser } = await requirePermission("news.create");
  await connectToDatabase();
  const categories = await Category.find({ isActive: true, deletedAt: null })
    .select("name nameBn")
    .sort({ order: 1, name: 1 })
    .lean()
    .exec();

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 pb-10">
      <header><Link href="/admin/news" className="text-sm font-semibold text-primary hover:underline">← All news</Link><p className="mt-5 text-xs font-bold uppercase tracking-[.18em] text-primary">News desk</p><h1 className="mt-2 text-3xl font-black">Create news</h1><p className="mt-2 text-sm text-muted-foreground">Write your story, upload a featured image, and choose when it should appear.</p></header>
      {categories.length ? (
        <NewsEditorForm
          action={createNews}
          categories={categories.map((item) => ({ id: item._id.toString(), label: `${item.nameBn} · ${item.name}` }))}
          canPublish={hasPermission(dbUser.role as UserRole, "news.publish")}
          submitLabel="Create story"
        />
      ) : <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm">Create an active category before writing news. <Link href="/admin/categories" className="font-bold underline">Manage categories</Link></p>}
    </main>
  );
}
