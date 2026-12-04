import Link from "next/link";

import { AuthForm } from "@/components/public/auth-form";

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded border bg-card p-6">
        <h1 className="text-2xl font-black">সাইন ইন</h1>
        <p className="mt-2 text-sm text-muted-foreground">আপনার CB NEWS অ্যাকাউন্টে প্রবেশ করুন।</p>
        <AuthForm mode="login" />
        <p className="mt-5 text-sm text-muted-foreground">অ্যাকাউন্ট নেই? <Link className="text-primary underline" href="/admin/sign-up">নিবন্ধন করুন</Link></p>
      </div>
    </main>
  );
}
