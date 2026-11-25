import { UserButton } from "@clerk/nextjs";

import { assignUserRole } from "@/app/admin/actions";
import { requirePermission } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { type UserRole } from "@/lib/permissions";
import { User } from "@/models/user";

const assignableRoles: readonly UserRole[] = [
  "super-admin",
  "admin",
  "editor",
  "reporter",
  "moderator",
  "advertiser",
  "contributor",
];

export default async function AdminDashboardPage() {
  const { dbUser } = await requirePermission("dashboard.access");
  await connectToDatabase();
  const canManageUsers = dbUser.role === "super-admin";
  const users = canManageUsers
    ? await User.find()
        .select("clerkId displayName email role isActive")
        .sort({ createdAt: -1 })
        .lean()
        .exec()
    : [];

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-6 py-12 pb-28">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-primary">CONTROL ROOM</p>
          <h1 className="mt-2 text-4xl font-semibold">Dashboard</h1>
        </div>
        <UserButton />
      </div>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Signed in as</p>
          <p className="mt-2 font-semibold">{dbUser.displayName}</p>
          <p className="mt-1 text-sm text-muted-foreground">{dbUser.role}</p>
        </article>
        <article className="rounded-2xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Account</p>
          <p className="mt-2 font-semibold">{dbUser.isActive ? "Active" : "Inactive"}</p>
        </article>
        <article className="rounded-2xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Access</p>
          <p className="mt-2 font-semibold">{canManageUsers ? "Full administration" : "Role-based"}</p>
        </article>
      </section>

      {canManageUsers ? (
        <section className="mt-8 rounded-2xl border bg-card p-6">
          <h2 className="text-xl font-semibold">User role management</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Role changes are enforced server-side and synchronized to Clerk.
          </p>
          <div className="mt-5 space-y-3">
            {users.map((user) => (
              <form action={assignUserRole} className="grid items-center gap-3 rounded-xl border p-4 sm:grid-cols-[1fr_180px_auto]" key={user.clerkId}>
                <div className="min-w-0">
                  <p className="truncate font-medium">{user.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email ?? user.clerkId}</p>
                </div>
                <input name="clerkId" type="hidden" value={user.clerkId} />
                <select className="h-10 rounded-lg border bg-background px-3" name="role" defaultValue={user.role}>
                  {assignableRoles.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
                <button className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" type="submit">Save</button>
              </form>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
