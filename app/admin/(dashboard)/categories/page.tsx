import Link from "next/link";
import { Types } from "mongoose";
import { notFound } from "next/navigation";
import { ArrowUpRight, FolderTree, Plus } from "lucide-react";

import { createCategory, deleteCategory, updateCategory } from "@/app/admin/category-actions";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/category";

const fieldClass = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

export default async function CategoriesAdminPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requirePermission("category.manage");
  await connectToDatabase();
  const { edit } = await searchParams;
  if (edit && !Types.ObjectId.isValid(edit)) notFound();
  const [categories, selected] = await Promise.all([
    Category.find({ deletedAt: null }).select("name nameBn slug parentCategory order isActive isVisible description image").sort({ order: 1, name: 1 }).lean().exec(),
    edit ? Category.findOne({ _id: edit, deletedAt: null }).lean().exec() : Promise.resolve(null),
  ]);
  if (edit && !selected) notFound();
  const formAction = selected ? updateCategory.bind(null, selected._id.toString()) : createCategory;
  const activeCount = categories.filter((item) => item.isActive).length;
  const topLevelCount = categories.filter((item) => !item.parentCategory).length;

  return (
    <section className="mx-auto w-full max-w-7xl space-y-7">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-7 text-white shadow-xl sm:p-9">
        <div className="absolute -right-10 -top-24 size-72 rounded-full bg-primary/30 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Newsroom structure</p><h1 className="mt-3 text-3xl font-black sm:text-4xl">Categories</h1><p className="mt-3 max-w-xl text-sm leading-6 text-white/65">Organize your coverage into clear sections and nested topics.</p></div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="All categories" value={categories.length} />
            <Stat label="Active" value={activeCount} />
            <Stat label="Top-level" value={topLevelCount} />
          </div>
        </div>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="min-w-0">
          <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-xl font-black">Your sections</h2><p className="mt-1 text-sm text-muted-foreground">Edit a section or archive ones you no longer use.</p></div><span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">{categories.length} total</span></div>
          <div className="grid gap-3 md:grid-cols-2">
            {categories.map((category, index) => {
              const children = categories.filter((item) => item.parentCategory?.toString() === category._id.toString()).length;
              const colors = ["bg-orange-500/10 text-orange-700", "bg-blue-500/10 text-blue-700", "bg-emerald-500/10 text-emerald-700", "bg-violet-500/10 text-violet-700"];
              return <article key={category._id.toString()} className="group rounded-2xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex items-start gap-3">
                  <div className={`grid size-12 shrink-0 place-items-center rounded-2xl ${colors[index % colors.length]}`}><FolderTree size={21} /></div>
                  <div className="min-w-0 flex-1"><h3 className="truncate font-bold">{category.nameBn}<span className="ml-2 font-normal text-muted-foreground">{category.name}</span></h3><Link href={`/category/${category.slug}`} target="_blank" className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs text-muted-foreground hover:text-primary">/{category.slug}<ArrowUpRight size={12} /></Link></div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${category.isActive ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"}`}>{category.isActive ? "ACTIVE" : "INACTIVE"}</span>
                </div>
                {category.description ? <p className="mt-3 line-clamp-2 text-xs leading-5 text-muted-foreground">{category.description}</p> : null}
                <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground"><span>{category.parentCategory ? "Subcategory" : "Top-level"}{children ? ` · ${children} subcategories` : ""}</span><span>{category.isVisible ? "Visible" : "Hidden"} · order {category.order}</span></div>
                <div className="mt-3 flex gap-2"><Link className="flex-1 rounded-lg border px-3 py-2 text-center text-xs font-bold transition hover:bg-secondary" href={`/admin/categories?edit=${category._id.toString()}`}>Edit section</Link><form action={deleteCategory.bind(null, category._id.toString())}><button className="rounded-lg border border-destructive/30 px-3 py-2 text-xs font-bold text-destructive transition hover:bg-destructive/5" type="submit">Archive</button></form></div>
              </article>;
            })}
            {!categories.length ? <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground md:col-span-2">No sections yet. Create your first category using the form.</p> : null}
          </div>
        </section>

        <aside className="xl:sticky xl:top-24">
          <form action={formAction} className="overflow-hidden rounded-2xl border bg-card shadow-md">
            <div className="border-b bg-gradient-to-r from-primary/10 to-transparent p-5"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"><Plus size={19} /></span><div><p className="text-xs font-bold uppercase tracking-wider text-primary">{selected ? "Update section" : "Build your taxonomy"}</p><h2 className="text-lg font-black">{selected ? "Edit category" : "Create category"}</h2></div></div></div>
            <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2"><label className="text-xs font-bold">English name<input className={fieldClass} name="name" defaultValue={selected?.name ?? ""} required maxLength={100} placeholder="Business" /></label><label className="text-xs font-bold">Bangla name<input className={fieldClass} name="nameBn" defaultValue={selected?.nameBn ?? ""} required maxLength={120} placeholder="ব্যবসা" /></label></div>
              <label className="block text-xs font-bold">URL slug<input className={fieldClass} name="slug" defaultValue={selected?.slug ?? ""} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="business" /></label>
              <label className="block text-xs font-bold">Parent section<select className={fieldClass} name="parentCategory" defaultValue={selected?.parentCategory?.toString() ?? ""}><option value="">Top-level category</option>{categories.filter((item) => item._id.toString() !== selected?._id.toString()).map((item) => <option key={item._id.toString()} value={item._id.toString()}>{item.nameBn} · {item.name}</option>)}</select></label>
              <label className="block text-xs font-bold">Description<textarea className="mt-1 min-h-24 w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" name="description" defaultValue={selected?.description ?? ""} maxLength={500} placeholder="What readers will find in this section" /></label>
              <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">Sort order<input className={fieldClass} name="order" type="number" min="0" defaultValue={selected?.order ?? 0} /></label><label className="text-xs font-bold">Image URL<input className={fieldClass} name="image" type="url" defaultValue={selected?.image ?? ""} placeholder="https://…" /></label></div>
              <div className="flex flex-wrap gap-x-5 gap-y-3 rounded-xl bg-secondary/50 p-3 text-sm"><label className="flex items-center gap-2"><input name="isActive" type="checkbox" className="size-4 accent-primary" defaultChecked={selected?.isActive ?? true} />Active</label><label className="flex items-center gap-2"><input name="isVisible" type="checkbox" className="size-4 accent-primary" defaultChecked={selected?.isVisible ?? true} />Show on site</label></div>
              <button className="h-11 w-full rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:opacity-90" type="submit">{selected ? "Save changes" : "Create category"}</button>
              {selected ? <Link className="block text-center text-xs font-semibold text-muted-foreground hover:text-foreground" href="/admin/categories">Cancel editing</Link> : null}
            </div>
          </form>
        </aside>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="min-w-24 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur"><p className="text-xs text-white/55">{label}</p><p className="mt-1 text-2xl font-black">{value}</p></div>;
}
