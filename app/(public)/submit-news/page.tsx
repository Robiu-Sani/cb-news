import type { Metadata } from "next";

import { submitUserNews } from "@/app/(public)/submit-news/actions";

export const metadata: Metadata = { title: "সংবাদ পাঠান" };
export const instant = false;

export default function SubmitNewsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-black">সংবাদ পাঠান</h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">তথ্যভিত্তিক সংবাদ বা প্রতিবেদন পাঠিয়ে আমাদের সম্পাদনা দলকে সহায়তা করুন।</p>
      <form action={submitUserNews} className="mt-8 grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="text-sm font-bold">নাম<input name="submitterName" required className="mt-2 h-11 w-full rounded-lg border bg-card px-3" /></label>
          <label className="text-sm font-bold">ইমেইল<input name="submitterEmail" type="email" required className="mt-2 h-11 w-full rounded-lg border bg-card px-3" /></label>
        </div>
        <label className="text-sm font-bold">শিরোনাম<input name="title" required maxLength={220} className="mt-2 h-11 w-full rounded-lg border bg-card px-3" /></label>
        <label className="text-sm font-bold">সংক্ষিপ্ত বিবরণ<textarea name="description" required maxLength={600} rows={3} className="mt-2 w-full rounded-lg border bg-card px-3 py-3" /></label>
        <label className="text-sm font-bold">বিস্তারিত<textarea name="content" required maxLength={50000} rows={10} className="mt-2 w-full rounded-lg border bg-card px-3 py-3" /></label>
        <button className="h-12 rounded-lg bg-primary text-sm font-bold text-primary-foreground" type="submit">প্রেরণ করুন</button>
      </form>
    </main>
  );
}
