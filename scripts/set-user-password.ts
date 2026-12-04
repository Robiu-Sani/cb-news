import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { hashPassword } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/user";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    throw new Error("Usage: npm run db:set-user-password -- user@example.com");
  }

  const input = createInterface({ input: stdin, output: stdout });
  try {
    const password = await input.question("New password (10+ characters): ");
    if (password.length < 10 || password.length > 128) {
      throw new Error("Password must be 10–128 characters.");
    }

    await connectToDatabase();
    const user = await User.findOne({ email }).select("+passwordHash").exec();
    if (!user) throw new Error("No account exists for that email.");

    user.passwordHash = hashPassword(password);
    user.role = user.role === "admin" ? "admin" : "user";
    await user.save();
    console.log("Account password updated.");
  } finally {
    input.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Password update failed.");
  process.exitCode = 1;
});
