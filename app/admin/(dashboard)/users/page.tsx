import Link from "next/link";
import { UserPlus, UsersRound } from "lucide-react";

import { deleteAdminUser, setAdminUserBlocked, updateAdminUser } from "@/app/admin/actions";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { requireRole } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/user";

const fieldClass = "h-10 w-full rounded-lg border bg-background px-3 text-sm";

export default async function AdminUsersPage() {
  await requireRole("admin");
  await connectToDatabase();
  const users = await User.find({ deletedAt: null })
    .select("displayName email username role isActive createdAt")
    .sort({ createdAt: -1, _id: -1 })
    .lean()
    .exec();
  const active = users.filter((user) => user.isActive).length;
  const admins = users.filter((user) => user.role === "admin" && user.isActive).length;

  return (
    <section className="mx-auto w-full max-w-7xl space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border bg-gradient-to-r from-indigo-500/10 via-card to-card p-6 sm:p-8">
        <div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Access control</p><h1 className="mt-2 text-3xl font-black">Users</h1><p className="mt-2 text-sm text-muted-foreground">Create accounts and manage roles, access, and account status.</p></div>
        <Link className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm hover:opacity-90" href="/admin/users/create"><UserPlus size={17} /> Add user</Link>
      </header>

      <div className="grid gap-3 sm:grid-cols-3"><Metric label="All accounts" value={users.length} /><Metric label="Active" value={active} /><Metric label="Active admins" value={admins} /></div>

      <section>
        <div className="mb-4 flex items-center justify-between"><div><h2 className="text-xl font-black">Account directory</h2><p className="mt-1 text-sm text-muted-foreground">Edit details, block access temporarily, or delete an account.</p></div><span className="text-xs text-muted-foreground">{users.length} accounts</span></div>
        {users.length ? <div className="grid gap-4 xl:grid-cols-2">
          {users.map((user) => <article key={user._id.toString()} className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
              <div className="flex min-w-0 items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><UsersRound size={21} /></span><div className="min-w-0"><h3 className="truncate font-bold">{user.displayName}</h3><p className="truncate text-sm text-muted-foreground">{user.email}</p>{user.username ? <p className="text-xs text-muted-foreground">@{user.username}</p> : null}</div></div>
              <div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${user.isActive ? "bg-emerald-500/10 text-emerald-700" : "bg-red-500/10 text-red-700"}`}>{user.isActive ? "ACTIVE" : "BLOCKED"}</span><span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold capitalize">{user.role}</span></div>
            </div>
            <div className="px-5 py-3 text-xs text-muted-foreground">Joined {user.createdAt ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(user.createdAt)) : "—"}</div>
            <div className="flex flex-wrap gap-2 border-t bg-secondary/20 p-4">
              <details className="group flex-1 basis-full rounded-xl border bg-card">
                <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold">Edit account <span className="float-right text-muted-foreground group-open:rotate-180">⌄</span></summary>
                <form action={updateAdminUser.bind(null, user._id.toString())} className="grid gap-3 border-t p-4 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-semibold">Display name<input className={fieldClass} name="displayName" defaultValue={user.displayName} required minLength={2} maxLength={120} /></label>
                  <label className="grid gap-1 text-xs font-semibold">Email<input className={fieldClass} name="email" type="email" defaultValue={user.email} required /></label>
                  <label className="grid gap-1 text-xs font-semibold">Username<input className={fieldClass} name="username" defaultValue={user.username ?? ""} pattern="[A-Za-z0-9_.-]{3,40}" /></label>
                  <label className="grid gap-1 text-xs font-semibold">Role<select className={fieldClass} name="role" defaultValue={user.role}><option value="user">User</option><option value="admin">Admin</option></select></label>
                  <button className="h-10 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground sm:col-span-2">Save account changes</button>
                </form>
              </details>
              <form action={setAdminUserBlocked.bind(null, user._id.toString(), user.isActive)}>
                <button className={`h-10 rounded-xl border px-4 text-sm font-bold ${user.isActive ? "text-amber-700 hover:bg-amber-500/5" : "text-emerald-700 hover:bg-emerald-500/5"}`} type="submit">{user.isActive ? "Block user" : "Unblock user"}</button>
              </form>
              <form action={deleteAdminUser.bind(null, user._id.toString())}><ConfirmSubmitButton label="Delete" className="h-10 rounded-xl border border-destructive/30 px-4 text-sm font-bold text-destructive hover:bg-destructive/5" /></form>
            </div>
          </article>)}
        </div> : <div className="rounded-2xl border border-dashed p-12 text-center"><UsersRound className="mx-auto text-muted-foreground" size={30} /><p className="mt-3 font-bold">No accounts yet</p><Link className="mt-4 inline-block text-sm font-bold text-primary underline" href="/admin/users/create">Create the first user</Link></div>}
      </section>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <article className="rounded-2xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-black">{value.toLocaleString("en-US")}</p></article>;
}
