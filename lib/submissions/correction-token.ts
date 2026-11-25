import { createHash, randomBytes } from "node:crypto";

export function createCorrectionToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashCorrectionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
