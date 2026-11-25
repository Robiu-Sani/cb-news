import type { Metadata } from "next";
import { connection } from "next/server";

import { submitUserNews } from "@/app/(public)/submit-news/actions";
import { SubmissionCategorySelect } from "@/components/public/submission-category-select";
import { SubmissionImageUploader } from "@/components/public/submission-image-uploader";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/category";

export const metadata: Metadata = { title: "সংবাদ পাঠান" };
export const instant = false;

export default async function SubmitNewsPage({
  searchParams,
}: {
  searchParams?: Promise<{ submitted?: string; corrected?: string }>;
}) {
  await connection();
  let categories: Array<{
    id: string;
    name: string;
    nameBn: string;
    parentId: string | null;
  }> = [];
  try {
    await connectToDatabase();
    const records = await Category.find({
      isActive: true,
      isVisible: true,
      deletedAt: null,
    })
      .select("name nameBn parentCategory")
      .sort({ order: 1, name: 1 })
      .lean()
      .exec();
    categories = records.map((category) => ({
      id: category._id.toString(),
      name: category.name,
      nameBn: category.nameBn,
      parentId: category.parentCategory?.toString() ?? null,
    }));
  } catch (error) {
    console.error("[submission] Unable to load news categories", error);
  }
  const params = await searchParams;
  const submitted = params?.submitted === "1";
  const corrected = params?.corrected === "1";

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-black">সংবাদ পাঠান</h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">
        তথ্যভিত্তিক সংবাদ বা প্রতিবেদন পাঠিয়ে আমাদের সম্পাদনা দলকে সহায়তা করুন।
        জমা দেওয়া সংবাদ যাচাই ও অনুমোদন না হওয়া পর্যন্ত প্রকাশিত হবে না।
      </p>
      {submitted ? (
        <p className="mt-5 rounded-lg border border-green-600/30 bg-green-50 p-4 text-sm text-green-900" role="status">
          আপনার সংবাদ জমা হয়েছে। সম্পাদকীয় দল যাচাই করার পর প্রয়োজনীয় ব্যবস্থা নেবে।
        </p>
      ) : null}
      {corrected ? (
        <p className="mt-5 rounded-lg border border-green-600/30 bg-green-50 p-4 text-sm text-green-900" role="status">
          সংশোধিত সংবাদ পুনরায় জমা হয়েছে এবং সম্পাদকীয় পর্যালোচনার জন্য অপেক্ষমাণ।
        </p>
      ) : null}
      {categories.length ? (
        <form action={submitUserNews} className="mt-8 grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-bold">
              প্রতিবেদকের নাম
              <input name="submitterName" required minLength={2} maxLength={120} className="mt-2 h-11 w-full rounded-lg border bg-card px-3" />
            </label>
            <label className="text-sm font-bold">
              ইমেইল
              <input name="submitterEmail" type="email" required maxLength={254} className="mt-2 h-11 w-full rounded-lg border bg-card px-3" />
            </label>
          </div>
          <label className="text-sm font-bold">
            ফোন (ঐচ্ছিক)
            <input name="submitterPhone" type="tel" maxLength={40} className="mt-2 h-11 w-full rounded-lg border bg-card px-3" />
          </label>
          <label className="text-sm font-bold">
            শিরোনাম
            <input name="title" required minLength={5} maxLength={220} className="mt-2 h-11 w-full rounded-lg border bg-card px-3" />
          </label>
          <label className="text-sm font-bold">
            সংক্ষিপ্ত বিবরণ
            <textarea name="description" required minLength={20} maxLength={600} rows={3} className="mt-2 w-full rounded-lg border bg-card px-3 py-3" />
          </label>
          <label className="text-sm font-bold">
            বিস্তারিত সংবাদ
            <textarea name="content" required minLength={50} maxLength={50000} rows={10} className="mt-2 w-full rounded-lg border bg-card px-3 py-3" />
          </label>
          <SubmissionCategorySelect categories={categories} />
          <label className="text-sm font-bold">
            স্থান / এলাকা (ঐচ্ছিক)
            <input name="location" maxLength={160} className="mt-2 h-11 w-full rounded-lg border bg-card px-3" />
          </label>
          <label className="text-sm font-bold">
            মূল সূত্রের URL (ঐচ্ছিক)
            <input name="originalUrl" type="url" maxLength={2048} className="mt-2 h-11 w-full rounded-lg border bg-card px-3" />
          </label>
          <SubmissionImageUploader name="featuredImage" label="প্রধান ছবি (ঐচ্ছিক)" maximumFiles={1} />
          <SubmissionImageUploader name="supportingImages" label="সহায়ক ছবি (সর্বোচ্চ ৪টি)" maximumFiles={4} />
          <label className="text-sm font-bold">
            অতিরিক্ত তথ্য (ঐচ্ছিক)
            <textarea name="additionalInfo" maxLength={10000} rows={3} className="mt-2 w-full rounded-lg border bg-card px-3 py-3" />
          </label>
          <label className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
            Website
            <input name="_website" tabIndex={-1} autoComplete="off" />
          </label>
          <button className="h-12 rounded-lg bg-primary text-sm font-bold text-primary-foreground" type="submit">
            প্রেরণ করুন
          </button>
        </form>
      ) : (
        <p className="mt-8 rounded-lg border p-4 text-sm text-muted-foreground">
          সংবাদ জমা দেওয়ার বিভাগগুলো বর্তমানে লোড করা যাচ্ছে না। পরে আবার চেষ্টা করুন।
        </p>
      )}
    </main>
  );
}
