import Link from "next/link";
import { createAdminUser } from "@/app/admin/actions";
import { requireRole } from "@/lib/auth";

const fieldClass = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm";

export default async function CreateAdminUserPage() {
  await requireRole("admin");
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6">
      <header><Link href="/admin/users" className="text-sm font-semibold text-primary hover:underline">← User directory</Link><p className="mt-5 text-xs font-bold uppercase tracking-[.18em] text-primary">Account administration</p><h1 className="mt-2 text-3xl font-black">Create a user</h1><p className="mt-2 text-sm text-muted-foreground">Add a newsroom or reader account. Admin access grants full dashboard permissions.</p></header>
      <form action={createAdminUser} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm sm:grid-cols-2">
        <label className="text-sm font-semibold">Display name<input className={fieldClass} name="displayName" required minLength={2} maxLength={120} autoComplete="name" /></label>
        <label className="text-sm font-semibold">Email address<input className={fieldClass} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
        <label className="text-sm font-semibold">Username <span className="font-normal text-muted-foreground">(optional)</span><input className={fieldClass} name="username" minLength={3} maxLength={40} pattern="[A-Za-z0-9_.-]{3,40}" autoComplete="username" /></label>
        <label className="text-sm font-semibold">Role<select className={fieldClass} name="role" defaultValue="user"><option value="user">User</option><option value="admin">Admin</option></select></label>
        <label className="text-sm font-semibold sm:col-span-2">Temporary password<input className={fieldClass} name="password" type="password" minLength={10} maxLength={128} autoComplete="new-password" required /><span className="mt-1 block text-xs font-normal text-muted-foreground">At least 10 characters. The account holder can sign in with this password.</span></label>
        <div className="flex flex-wrap justify-between gap-3 border-t pt-4 sm:col-span-2"><Link href="/admin/users" className="rounded-xl border px-4 py-2.5 text-sm font-semibold">Cancel</Link><button className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">Create account</button></div>
      </form>
    </main>
  );
}
