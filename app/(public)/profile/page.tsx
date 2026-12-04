import { redirect } from "next/navigation";

import { SavedNewsList } from "@/components/public/saved-news-list";
import { logoutAction } from "@/app/auth-actions";
import { getCurrentUser } from "@/lib/auth";

export default async function UserProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login?redirect_url=%2Fprofile");

  return (
    <main className="mx-auto min-h-[60vh] w-full max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-primary">MY ACCOUNT</p>
          <h1 className="mt-2 text-3xl font-black">{user.displayName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
        </div>
        <form action={logoutAction}>
          <button className="rounded border px-4 py-2 text-sm" type="submit">সাইন আউট</button>
        </form>
      </div>
      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold">সংরক্ষিত সংবাদ</h2>
        <SavedNewsList />
      </section>
    </main>
  );
}
