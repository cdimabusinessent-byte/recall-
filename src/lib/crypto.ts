import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIX = "v1:";
const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;

function key(): Buffer {
  const secret = process.env.KEY_SECRET || process.env.SESSION_SECRET || "dev-only-secret-change-me";
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const packed = Buffer.concat([iv, tag, enc]);
  return PREFIX + packed.toString("base64");
}

export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return null;
  if (!stored.startsWith(PREFIX)) {
    // Legacy plaintext value. Return as-is so old rows keep working.
    return stored;
  }
  try {
    const packed = Buffer.from(stored.slice(PREFIX.length), "base64");
    if (packed.length < IV_LEN + TAG_LEN) return null;
    const iv = packed.subarray(0, IV_LEN);
    const tag = packed.subarray(IV_LEN, IV_LEN + TAG_LEN);
    const enc = packed.subarray(IV_LEN + TAG_LEN);
    const decipher = createDecipheriv(ALGO, key(), iv);
    decipher.setAuthTag(tag);
    const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    // Could not decrypt (wrong key or corrupt). Treat as unusable.
    return null;
  }
}

export function isEncrypted(stored: string | null | undefined): boolean {
  return Boolean(stored && stored.startsWith(PREFIX));
}