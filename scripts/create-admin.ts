import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { hashPassword } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/user";

async function main() {
  const input = createInterface({ input: stdin, output: stdout });
  try {
    const emailArgument = process.argv[2]?.trim().toLowerCase() ||
      (await input.question("Administrator email: ")).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailArgument) || emailArgument.length > 254) {
      throw new Error("Enter a valid administrator email address.");
    }
    const displayName = (await input.question("Administrator name: ")).trim();
    const password = await input.question("Administrator password (10+ characters): ");
    if (displayName.length < 2 || displayName.length > 120) {
      throw new Error("Administrator name must be 2–120 characters.");
    }
    if (password.length < 10 || password.length > 128) {
      throw new Error("Administrator password must be 10–128 characters.");
    }

    await connectToDatabase();
    const existing = await User.findOne({ email: emailArgument }).exec();
    if (
      existing?.role !== "admin" &&
      (await User.exists({ role: "admin", isActive: true }))
    ) {
      throw new Error("An administrator already exists; use the admin panel to change roles.");
    }
    if (existing) {
      existing.displayName = displayName;
      existing.passwordHash = hashPassword(password);
      existing.role = "admin";
      existing.isActive = true;
      existing.deletedAt = undefined;
      await existing.save();
    } else {
      await User.create({
        email: emailArgument,
        displayName,
        passwordHash: hashPassword(password),
        role: "admin",
        isActive: true,
      });
    }
    console.log("Administrator account created or updated.");
  } finally {
    input.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Administrator setup failed.");
  process.exitCode = 1;
});
