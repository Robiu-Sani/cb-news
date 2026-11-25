import { PublicFooter } from "@/components/public/public-footer";
import { PublicHeader } from "@/components/public/public-header";
import { listVisibleCategories } from "@/repositories/categories";
import { listNewsFlags } from "@/repositories/news";
import { connection } from "next/server";

export const instant = false;

export default async function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await connection();
  let categories: Awaited<ReturnType<typeof listVisibleCategories>> = [];
  let breaking: Awaited<ReturnType<typeof listNewsFlags>> = [];
  try {
    [categories, breaking] = await Promise.all([
      listVisibleCategories(),
      listNewsFlags({ isBreaking: true, limit: 5 }),
    ]);
  } catch (error) {
    console.error("[public] Unable to load public site navigation", error);
  }

  return (
    <>
      <PublicHeader categories={categories} breaking={breaking} />
      {children}
      <PublicFooter />
    </>
  );
}
