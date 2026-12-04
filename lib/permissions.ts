export const permissionNames = [
  "dashboard.access",
  "news.create",
  "news.edit",
  "news.delete",
  "news.publish",
  "news.approve",
  "category.manage",
  "advertisement.manage",
  "user.manage",
  "api.manage",
  "settings.manage",
  "page.manage",
  "market.manage",
  "youtube.manage",
] as const;

export type Permission = (typeof permissionNames)[number];
export type UserRole =
  | "admin"
  | "user";

export const rolePermissions: Record<UserRole, readonly Permission[]> = {
  admin: permissionNames,
  user: [],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return rolePermissions[role].includes(permission);
}
