import "server-only";

import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { ApiError } from "@/lib/api-error";
import { connectToDatabase } from "@/lib/mongodb";
import { hasPermission, type Permission, type UserRole } from "@/lib/permissions";
import { AuthSession } from "@/models/auth-session";
import { User } from "@/models/user";

const sessionCookieName = "cbnews_session";
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, encoded: string): boolean {
  const [algorithm, salt, expectedHash] = encoded.split("$");
  if (
    algorithm !== "scrypt" ||
    !/^[a-f\d]{32}$/i.test(salt ?? "") ||
    !/^[a-f\d]{128}$/i.test(expectedHash ?? "")
  ) {
    return false;
  }
  const expected = Buffer.from(expectedHash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createAuthSession(userId: string): Promise<void> {
  await connectToDatabase();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionLifetimeMs);
  await AuthSession.create({
    user: userId,
    tokenHash: hashSessionToken(token),
    expiresAt,
  });
  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyAuthSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (token) {
    await connectToDatabase();
    await AuthSession.deleteOne({ tokenHash: hashSessionToken(token) }).exec();
  }
  cookieStore.delete(sessionCookieName);
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (!token) return null;

  await connectToDatabase();
  const session = await AuthSession.findOne({
    tokenHash: hashSessionToken(token),
    expiresAt: { $gt: new Date() },
  })
    .lean()
    .exec();
  if (!session) return null;
  const user = await User.findOne({
    _id: session.user,
    isActive: true,
    deletedAt: null,
  })
    .select("email displayName username avatarUrl role isActive")
    .lean()
    .exec();
  return user ?? null;
}

export async function requireAuth() {
  const dbUser = await getCurrentUser();
  if (!dbUser) throw new ApiError("Authentication required.", 401);
  return { dbUser };
}

export async function requireRole(role: UserRole | readonly UserRole[]) {
  const context = await requireAuth();
  const roles = Array.isArray(role) ? role : [role];
  if (!roles.includes(context.dbUser.role)) {
    throw new ApiError("You do not have the required role.", 403);
  }
  return context;
}

export async function requirePermission(permission: Permission) {
  const context = await requireAuth();
  if (!hasPermission(context.dbUser.role, permission)) {
    throw new ApiError("You do not have permission for this action.", 403);
  }
  return context;
}

export async function requireAdmin() {
  return requireRole("admin");
}

export async function registerUser(input: {
  email: string;
  password: string;
  displayName: string;
}) {
  await connectToDatabase();
  const email = input.email.trim().toLowerCase();
  if (await User.exists({ email })) {
    throw new ApiError("An account already uses this email.", 409);
  }
  let user;
  try {
    user = await User.create({
      email,
      passwordHash: hashPassword(input.password),
      displayName: input.displayName.trim(),
      role: "user",
      isActive: true,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new ApiError("An account already uses this email.", 409);
    }
    throw error;
  }
  await createAuthSession(user._id.toString());
}

export async function loginUser(input: {
  email: string;
  password: string;
}) {
  await connectToDatabase();
  const user = await User.findOne({
    email: input.email.trim().toLowerCase(),
    isActive: true,
    deletedAt: null,
  })
    .select("+passwordHash")
    .exec();
  if (!user || !verifyPassword(input.password, user.passwordHash)) {
    throw new ApiError("Email or password is incorrect.", 401);
  }
  await createAuthSession(user._id.toString());
  return user.role;
}

export { sessionCookieName };
