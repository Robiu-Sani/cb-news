"use client";

import { useState, type FormEvent } from "react";

export function ContactForm() {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setMessage("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          subject: formData.get("subject"),
          message: formData.get("message"),
        }),
      });
      const result = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(result.error || result.message || "Unable to send your message.");
      }
      form.reset();
      setMessage("আপনার বার্তা গ্রহণ করা হয়েছে। ধন্যবাদ।");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="mt-10 space-y-4 rounded border bg-card p-5 sm:p-7" onSubmit={submit}>
      <h2 className="text-xl font-bold">আমাদের লিখুন</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">নাম<input className="mt-1 h-10 w-full rounded border bg-background px-3" name="name" required minLength={2} maxLength={120} /></label>
        <label className="text-sm">ইমেইল<input className="mt-1 h-10 w-full rounded border bg-background px-3" name="email" type="email" required maxLength={254} /></label>
      </div>
      <label className="block text-sm">বিষয়<input className="mt-1 h-10 w-full rounded border bg-background px-3" name="subject" required minLength={3} maxLength={200} /></label>
      <label className="block text-sm">বার্তা<textarea className="mt-1 w-full rounded border bg-background px-3 py-2" name="message" rows={6} required minLength={10} maxLength={10000} /></label>
      <button className="h-10 rounded bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60" type="submit" disabled={sending}>
        {sending ? "পাঠানো হচ্ছে..." : "বার্তা পাঠান"}
      </button>
      <p className="text-sm" aria-live="polite">{message}</p>
    </form>
  );
}
