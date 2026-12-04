import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { mobileDevices } from "../db/schema";

export async function hashSecret(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function randomSecret() {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "");
}

export async function deviceFromRequest(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const tokenHash = await hashSecret(token);
  const [device] = await getDb().select().from(mobileDevices).where(eq(mobileDevices.tokenHash, tokenHash)).limit(1);
  return device ?? null;
}
