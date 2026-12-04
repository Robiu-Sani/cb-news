"use server";

import { redirect } from "next/navigation";
import { z, ZodError } from "zod";

import { ApiError } from "@/lib/api-error";
import { loginUser, registerUser, destroyAuthSession } from "@/lib/auth";

export interface AuthActionState {
  error?: string;
}

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
  displayName: z.string().trim().min(2).max(120),
});

export async function loginAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  try {
    const input = loginSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    const role = await loginUser(input);
    redirect(role === "admin" ? "/admin" : "/profile");
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    if (error instanceof ZodError) return { error: "ইমেইল ও পাসওয়ার্ড ঠিকভাবে লিখুন।" };
    throw error;
  }
}

export async function registerAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  try {
    const input = registerSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
      displayName: formData.get("displayName"),
    });
    await registerUser(input);
    redirect("/profile");
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    if (error instanceof ZodError) return { error: "তথ্য যাচাই করুন; পাসওয়ার্ড কমপক্ষে ১০ অক্ষরের হতে হবে।" };
    throw error;
  }
}

export async function logoutAction() {
  await destroyAuthSession();
  redirect("/");
}
