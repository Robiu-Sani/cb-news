import assert from "node:assert/strict";
import test from "node:test";

import {
  hasPermission,
  rolePermissions,
  permissionNames,
  type Permission,
  type UserRole,
} from "@/lib/permissions";

const roles: readonly UserRole[] = [
  "super-admin",
  "admin",
  "editor",
  "reporter",
  "moderator",
  "advertiser",
  "contributor",
];

test("every supported role has dashboard access", () => {
  for (const role of roles) {
    assert.equal(
      hasPermission(role, "dashboard.access"),
      true,
      `${role} must have dashboard access`,
    );
  }
});

test("super-admin has every permission", () => {
  for (const permission of permissionNames) {
    assert.equal(hasPermission("super-admin", permission), true);
  }
});

test("least-privilege role permissions match the intended matrix", () => {
  assert.equal(hasPermission("contributor", "news.create"), true);
  assert.equal(hasPermission("contributor", "news.publish"), false);
  assert.equal(hasPermission("reporter", "news.edit"), true);
  assert.equal(hasPermission("editor", "news.publish"), true);
  assert.equal(hasPermission("moderator", "news.approve"), true);
  assert.equal(hasPermission("advertiser", "advertisement.manage"), true);
  assert.equal(hasPermission("admin", "settings.manage"), true);
  assert.equal(hasPermission("admin", "user.manage"), false);
  assert.equal(hasPermission("admin", "market.manage"), true);
  assert.equal(hasPermission("editor", "market.manage"), false);
});

test("all role permission entries are known permissions", () => {
  const known = new Set<Permission>(permissionNames);
  for (const role of roles) {
    for (const permission of rolePermissions[role]) {
      assert.equal(known.has(permission), true);
    }
  }
});
