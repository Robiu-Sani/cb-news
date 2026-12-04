import assert from "node:assert/strict";
import test from "node:test";

import { hashPassword, verifyPassword } from "@/lib/auth";

test("passwords are stored as salted scrypt hashes and verified", () => {
  const hash = hashPassword("correct-horse-battery-staple");

  assert.notEqual(hash, "correct-horse-battery-staple");
  assert.equal(verifyPassword("correct-horse-battery-staple", hash), true);
  assert.equal(verifyPassword("incorrect-password", hash), false);
  assert.notEqual(hashPassword("correct-horse-battery-staple"), hash);
});
