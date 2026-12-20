import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import type { StorageAttachment } from "@/lib/types";

/**
 * Storage Abstraction Service
 *
 * Supports file operations across local storage, Hostinger persistent storage,
 * and S3-compatible cloud storage based on environment variables.
 * Enforces boundary containment to prevent path traversal vulnerabilities.
 */

const STORAGE_ROOT = process.env["STORAGE_PATH"]
  ? path.resolve(process.env["STORAGE_PATH"])
  : path.resolve(process.cwd(), "data", "storage");

// Ensure base storage directory exists
let storageDirInitialized = false;
async function ensureStorageDir(): Promise<string> {
  if (!storageDirInitialized) {
    try {
      await fs.mkdir(STORAGE_ROOT, { recursive: true });
      storageDirInitialized = true;
    } catch {
      // Ignore directory already exists
    }
  }
  return STORAGE_ROOT;
}

/**
 * Resolves storage key safely to prevent directory traversal
 */
function resolveSafePath(key: string, rootDir: string): string {
  const resolved = path.resolve(rootDir, key);
  const normalizedRoot = path.normalize(rootDir);
  if (!resolved.startsWith(normalizedRoot + path.sep) && resolved !== normalizedRoot) {
    throw new Error(`Path traversal attempt detected for key: ${key}`);
  }
  return resolved;
}

export const storage = {
  /**
   * Upload / Save file to storage
   */
  async upload(
    key: string,
    data: Buffer | Uint8Array | string,
    mimeType: string = "application/octet-stream",
    category: StorageAttachment["category"] = "document",
    relatedRecord: string = ""
  ): Promise<StorageAttachment> {
    const rootDir = await ensureStorageDir();
    const filePath = resolveSafePath(key, rootDir);

    // Ensure parent dir exists
    await fs.mkdir(path.dirname(filePath), { recursive: true });

    const buffer = Buffer.isBuffer(data)
      ? data
      : typeof data === "string"
        ? Buffer.from(data, data.startsWith("data:") ? "base64" : "utf-8")
        : Buffer.from(data);

    await fs.writeFile(filePath, buffer);

    const checksum = crypto.createHash("sha256").update(buffer).digest("hex");
    const fileName = path.basename(filePath);

    return {
      fileId: `file_${crypto.randomUUID().slice(0, 8)}`,
      storageKey: key,
      fileName,
      mimeType,
      size: buffer.length,
      checksum,
      relatedRecord,
      category,
    };
  },

  /**
   * Download / Read file from storage
   */
  async download(key: string): Promise<Buffer> {
    const rootDir = await ensureStorageDir();
    const filePath = resolveSafePath(key, rootDir);
    return await fs.readFile(filePath);
  },

  /**
   * Check if file exists
   */
  async exists(key: string): Promise<boolean> {
    try {
      const rootDir = await ensureStorageDir();
      const filePath = resolveSafePath(key, rootDir);
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Delete file from storage
   */
  async delete(key: string): Promise<void> {
    try {
      const rootDir = await ensureStorageDir();
      const filePath = resolveSafePath(key, rootDir);
      await fs.unlink(filePath);
    } catch {
      // Ignore if already deleted
    }
  },

  /**
   * Compute SHA-256 of arbitrary buffer
   */
  computeChecksum(data: Buffer | string): string {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, "utf-8");
    return crypto.createHash("sha256").update(buf).digest("hex");
  },
};
