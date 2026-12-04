import { redirect } from "next/navigation";
import { connection } from "next/server";

import { ApiError } from "@/lib/api-error";
import { requirePermission } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const instant = false;

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await connection();
  let dbUser;
  try {
    ({ dbUser } = await requirePermission("dashboard.access"));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/admin/login");
    }
    if (error instanceof ApiError && error.status === 403) {
      redirect("/profile");
    }
    throw error;
  }

  return (
    <AdminShell displayName={dbUser.displayName} role={dbUser.role}>
      {children}
    </AdminShell>
  );
}
