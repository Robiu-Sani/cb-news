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
  | "super-admin"
  | "admin"
  | "editor"
  | "reporter"
  | "moderator"
  | "advertiser"
  | "contributor";

const dashboardPermissions: readonly Permission[] = ["dashboard.access"];
const newsPermissions: readonly Permission[] = [
  "news.create",
  "news.edit",
];

export const rolePermissions: Record<UserRole, readonly Permission[]> = {
  "super-admin": permissionNames,
  admin: permissionNames.filter((permission) => permission !== "user.manage"),
  editor: [
    ...dashboardPermissions,
    ...newsPermissions,
    "news.delete",
    "news.publish",
    "news.approve",
    "category.manage",
    "page.manage",
  ],
  reporter: [...dashboardPermissions, ...newsPermissions],
  moderator: [
    ...dashboardPermissions,
    "news.edit",
    "news.delete",
    "news.approve",
  ],
  advertiser: [...dashboardPermissions, "advertisement.manage"],
  contributor: [...dashboardPermissions, "news.create", "news.edit"],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return rolePermissions[role].includes(permission);
}
