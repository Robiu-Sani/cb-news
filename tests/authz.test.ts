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
  "admin",
  "user",
];

test("admin has every permission", () => {
  for (const permission of permissionNames) {
    assert.equal(hasPermission("admin", permission), true);
  }
});

test("regular users do not receive dashboard permissions", () => {
  for (const permission of permissionNames) {
    assert.equal(hasPermission("user", permission), false);
  }
});

test("all role permission entries are known permissions", () => {
  const known = new Set<Permission>(permissionNames);
  for (const role of roles) {
    for (const permission of rolePermissions[role]) {
      assert.equal(known.has(permission), true);
    }
  }
});
