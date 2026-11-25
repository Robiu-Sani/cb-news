import "server-only";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";

import { ApiError } from "@/lib/api-error";
import { getServerEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { hasPermission, type Permission, type UserRole } from "@/lib/permissions";
import { User } from "@/models/user";

function getBootstrapRole(clerkId: string): UserRole {
  const { SUPER_ADMIN_CLERK_IDS } = getServerEnv();
  const bootstrapIds = (SUPER_ADMIN_CLERK_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return bootstrapIds.includes(clerkId) ? "super-admin" : "contributor";
}

function getClerkEmail(clerkUser: Awaited<ReturnType<typeof currentUser>>) {
  if (!clerkUser) return undefined;
  return (
    clerkUser.emailAddresses.find(
      (email) => email.id === clerkUser.primaryEmailAddressId,
    )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress
  );
}

export async function syncCurrentUser() {
  const { CLERK_SECRET_KEY, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY } =
    getServerEnv();

  if (!CLERK_SECRET_KEY || !NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    throw new Error(
      "Clerk authentication requires both CLERK_SECRET_KEY and NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.",
    );
  }

  const { userId } = await auth();
  if (!userId) {
    throw new ApiError("Authentication required.", 401);
  }

  const user = await currentUser();
  if (!user) {
    throw new ApiError("Authentication required.", 401);
  }

  await connectToDatabase();
  const email = getClerkEmail(user);
  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.username ||
    email ||
    "Newsroom member";

  const dbUser = await User.findOneAndUpdate(
    { clerkId: user.id },
    {
      $set: {
        email,
        displayName,
        username: user.username ?? undefined,
        avatarUrl: user.imageUrl || undefined,
      },
      $setOnInsert: {
        clerkId: user.id,
        role: getBootstrapRole(user.id),
        isActive: true,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )
    .lean()
    .exec();

  if (!dbUser) {
    throw new Error("Unable to synchronize the authenticated user.");
  }
  if (!dbUser.isActive) {
    throw new ApiError("This account is inactive.", 403);
  }

  await clerkClient()
    .then((client) =>
      client.users.updateUser(user.id, {
        publicMetadata: {
          ...user.publicMetadata,
          role: dbUser.role,
        },
      }),
    )
    .catch((error: unknown) => {
      console.error("[auth] Unable to synchronize Clerk role metadata", error);
    });

  return { clerkUser: user, dbUser };
}

export async function requireAuth() {
  return syncCurrentUser();
}

export async function requireRole(role: UserRole | readonly UserRole[]) {
  const context = await requireAuth();
  const roles = Array.isArray(role) ? role : [role];
  if (!roles.includes(context.dbUser.role as UserRole)) {
    throw new ApiError("You do not have the required role.", 403);
  }
  return context;
}

export async function requirePermission(permission: Permission) {
  const context = await requireAuth();
  if (!hasPermission(context.dbUser.role as UserRole, permission)) {
    throw new ApiError("You do not have permission for this action.", 403);
  }
  return context;
}

export async function requireUser() {
  return (await requireAuth()).clerkUser;
}

export async function requireAdmin() {
  return requireRole(["super-admin", "admin"]);
}
