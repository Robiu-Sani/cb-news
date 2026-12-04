"use client";

import { useActionState } from "react";

import {
  loginAction,
  registerAction,
  type AuthActionState,
} from "@/app/auth-actions";

const initialState: AuthActionState = {};

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const action = mode === "login" ? loginAction : registerAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="mt-6 grid gap-4">
      {mode === "register" ? (
        <label className="grid gap-1 text-sm">নাম
          <input autoComplete="name" className="h-11 rounded border bg-background px-3" maxLength={120} minLength={2} name="displayName" required />
        </label>
      ) : null}
      <label className="grid gap-1 text-sm">ইমেইল
        <input autoComplete="email" className="h-11 rounded border bg-background px-3" name="email" required type="email" />
      </label>
      <label className="grid gap-1 text-sm">
        পাসওয়ার্ড{mode === "register" ? " (কমপক্ষে ১০ অক্ষর)" : ""}
        <input
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          className="h-11 rounded border bg-background px-3"
          minLength={mode === "register" ? 10 : undefined}
          name="password"
          required
          type="password"
        />
      </label>
      {state.error ? <p className="text-sm text-destructive" role="alert">{state.error}</p> : null}
      <button className="h-11 rounded bg-primary font-bold text-primary-foreground disabled:opacity-60" disabled={pending} type="submit">
        {pending ? "অপেক্ষা করুন…" : mode === "login" ? "সাইন ইন" : "অ্যাকাউন্ট তৈরি"}
      </button>
    </form>
  );
}
