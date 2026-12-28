import "server-only";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

const BUCKET = "uploads";

function store(): Files | null {
  if (!process.env.AWS_ENDPOINT_URL_S3 || !process.env.AWS_ACCESS_KEY_ID) return null;
  return new Files({ adapter: neon({ bucket: BUCKET }) });
}

export function storageReady() {
  return Boolean(process.env.AWS_ENDPOINT_URL_S3 && process.env.AWS_ACCESS_KEY_ID);
}

export function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);
}

export async function putOriginal(key: string, bytes: Uint8Array, contentType: string) {
  const files = store();
  if (!files) return false;
  try {
    await files.upload(key, bytes, { contentType: contentType || "application/octet-stream" });
    return true;
  } catch (error) {
    console.warn("[storage] upload failed", error);
    return false;
  }
}

export async function originalUrl(key: string) {
  const files = store();
  if (!files) return null;
  try {
    return await files.url(key, { expiresIn: 3600 });
  } catch (error) {
    console.warn("[storage] sign failed", error);
    return null;
  }
}

export async function deleteOriginal(key: string) {
  const files = store();
  if (!files) return false;
  try {
    await files.delete(key);
    return true;
  } catch (error) {
    console.warn("[storage] delete failed", error);
    return false;
  }
}
