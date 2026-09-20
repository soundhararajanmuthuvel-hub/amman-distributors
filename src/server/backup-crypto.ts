import crypto from "node:crypto";
import type { EncryptedBackupEnvelope } from "@/lib/types";

/**
 * Backup Cryptography Service
 *
 * Implements bank-grade authenticated encryption (AES-256-GCM) with PBKDF2 key derivation.
 * Computes SHA-256 cryptographic hashes for integrity verification.
 */

const PBKDF2_ITERATIONS = 100_000;
const KEY_LENGTH = 32; // 256 bits
const SALT_LENGTH = 16; // 128 bits
const IV_LENGTH = 12; // 96 bits standard for AES-GCM
const AUTH_TAG_LENGTH = 16; // 128 bits

/**
 * Calculates cryptographic SHA-256 checksum
 */
export function calculateSha256(data: string | Buffer): string {
  const buf = typeof data === "string" ? Buffer.from(data, "utf-8") : data;
  return crypto.createHash("sha256").update(buf).digest("hex");
}

/**
 * Derives a 256-bit encryption key from password and salt using PBKDF2
 */
function deriveKey(password: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, "sha256");
}

/**
 * Encrypts arbitrary plaintext backup data using AES-256-GCM
 */
export function encryptBackup(
  plainText: string,
  password: string
): EncryptedBackupEnvelope {
  if (!password || password.trim().length === 0) {
    throw new Error("Encryption password cannot be empty");
  }

  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = deriveKey(password, salt);

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  const encryptedBuffer = Buffer.concat([
    cipher.update(plainText, "utf-8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return {
    format: "amman-distributors-encrypted",
    version: "1.0",
    cipher: "aes-256-gcm",
    kdf: "pbkdf2",
    kdfParams: { iterations: PBKDF2_ITERATIONS, hash: "sha256" },
    salt: salt.toString("hex"),
    iv: iv.toString("hex"),
    authTag: authTag.toString("hex"),
    encryptedData: encryptedBuffer.toString("base64"),
  };
}

/**
 * Decrypts an AES-256-GCM encrypted backup envelope
 */
export function decryptBackup(
  envelope: EncryptedBackupEnvelope,
  password: string
): string {
  if (!password) {
    throw new Error("Password is required to decrypt this backup file");
  }

  if (envelope.cipher !== "aes-256-gcm") {
    throw new Error(`Unsupported cipher algorithm: ${envelope.cipher}`);
  }

  try {
    const salt = Buffer.from(envelope.salt, "hex");
    const iv = Buffer.from(envelope.iv, "hex");
    const authTag = Buffer.from(envelope.authTag, "hex");
    const encryptedBuffer = Buffer.from(envelope.encryptedData, "base64");

    const key = deriveKey(password, salt);

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, {
      authTagLength: AUTH_TAG_LENGTH,
    });

    decipher.setAuthTag(authTag);

    const decryptedBuffer = Buffer.concat([
      decipher.update(encryptedBuffer),
      decipher.final(),
    ]);

    return decryptedBuffer.toString("utf-8");
  } catch (err: any) {
    throw new Error("Backup integrity verification failed or incorrect password.");
  }
}

/**
 * Checks if a parsed JSON payload is an encrypted backup envelope
 */
export function isEncryptedEnvelope(obj: any): obj is EncryptedBackupEnvelope {
  return (
    obj &&
    typeof obj === "object" &&
    obj.format === "amman-distributors-encrypted" &&
    typeof obj.encryptedData === "string" &&
    typeof obj.authTag === "string" &&
    typeof obj.salt === "string" &&
    typeof obj.iv === "string"
  );
}
