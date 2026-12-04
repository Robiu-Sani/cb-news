import Link from "next/link";

import { AuthForm } from "@/components/public/auth-form";

export default function AdminSignUpPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded border bg-card p-6">
        <h1 className="text-2xl font-black">নতুন অ্যাকাউন্ট</h1>
        <p className="mt-2 text-sm text-muted-foreground">নিবন্ধনের পর ব্যবহারকারী হিসেবে সাইন ইন হবে।</p>
        <AuthForm mode="register" />
        <p className="mt-5 text-sm text-muted-foreground">আগে থেকেই অ্যাকাউন্ট আছে? <Link className="text-primary underline" href="/admin/login">সাইন ইন করুন</Link></p>
      </div>
    </main>
  );
}
