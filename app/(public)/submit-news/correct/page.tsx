import type { Metadata } from "next";
import { connection } from "next/server";

import { resubmitCorrectedNews } from "@/app/admin/submission-actions";
import { hashCorrectionToken } from "@/lib/submissions/correction-token";
import { connectToDatabase } from "@/lib/mongodb";
import { UserSubmission } from "@/models/user-submission";

export const metadata: Metadata = {
  title: "সংবাদ সংশোধন",
  robots: { index: false, follow: false },
};
export const instant = false;

export default async function CorrectSubmissionPage({
  searchParams,
}: {
  searchParams?: Promise<{ token?: string }>;
}) {
  await connection();
  const token = (await searchParams)?.token ?? "";
  if (!/^[a-f0-9]{64}$/.test(token)) return <InvalidCorrectionLink />;

  await connectToDatabase();
  const submission = await UserSubmission.findOne({
    status: "needs-correction",
    correctionTokenHash: hashCorrectionToken(token),
    correctionTokenExpiresAt: { $gt: new Date() },
    deletedAt: null,
  })
    .select("title description content")
    .lean()
    .exec();
  if (!submission) return <InvalidCorrectionLink />;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <meta name="referrer" content="no-referrer" />
      <h1 className="text-3xl font-black">সংবাদ সংশোধন করুন</h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">
        সম্পাদকীয় দলের অনুরোধ অনুযায়ী সংবাদটি সংশোধন করে পুনরায় জমা দিন। লিংকটি
        একবার ব্যবহারযোগ্য এবং ১৪ দিন পর মেয়াদোত্তীর্ণ হবে।
      </p>
      <form action={resubmitCorrectedNews} className="mt-8 grid gap-5">
        <input type="hidden" name="token" value={token} />
        <label className="text-sm font-bold">
          শিরোনাম
          <input
            name="title"
            defaultValue={submission.title}
            required
            minLength={5}
            maxLength={220}
            className="mt-2 h-11 w-full rounded-lg border bg-card px-3"
          />
        </label>
        <label className="text-sm font-bold">
          সংক্ষিপ্ত বিবরণ
          <textarea
            name="description"
            defaultValue={submission.description}
            required
            minLength={20}
            maxLength={600}
            rows={3}
            className="mt-2 w-full rounded-lg border bg-card px-3 py-3"
          />
        </label>
        <label className="text-sm font-bold">
          বিস্তারিত সংবাদ
          <textarea
            name="content"
            defaultValue={submission.content}
            required
            minLength={50}
            maxLength={50000}
            rows={10}
            className="mt-2 w-full rounded-lg border bg-card px-3 py-3"
          />
        </label>
        <button className="h-12 rounded-lg bg-primary text-sm font-bold text-primary-foreground">
          সংশোধিত সংবাদ জমা দিন
        </button>
      </form>
    </main>
  );
}

function InvalidCorrectionLink() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-black">সংশোধন লিংকটি আর বৈধ নেই</h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">
        লিংকটি মেয়াদোত্তীর্ণ, ইতিমধ্যে ব্যবহার করা হয়েছে, অথবা ভুল। সহায়তার জন্য
        সম্পাদকীয় দলের সঙ্গে যোগাযোগ করুন।
      </p>
    </main>
  );
}
