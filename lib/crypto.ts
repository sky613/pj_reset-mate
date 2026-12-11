import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { getEnv, parsePreviousKeys } from "./env";

export function encryptText(text: string, context: string) {
  const env = getEnv();
  if (!env.TEXT_ENCRYPTION_KEY) throw new Error("Text encryption key unavailable");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(env.TEXT_ENCRYPTION_KEY, "base64"), iv);
  cipher.setAAD(Buffer.from(context));
  const ciphertext = Buffer.concat([cipher.update(text, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { ciphertext, iv, keyVersion: env.TEXT_ENCRYPTION_KEY_VERSION };
}

export function decryptText(ciphertext: Buffer, iv: Buffer, keyVersion: number, context: string) {
  const env = getEnv();
  const key = keyVersion === env.TEXT_ENCRYPTION_KEY_VERSION
    ? env.TEXT_ENCRYPTION_KEY
    : parsePreviousKeys(env.TEXT_ENCRYPTION_PREVIOUS_KEYS)[String(keyVersion)];
  if (!key) throw new Error("Text encryption key version unavailable");
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(key, "base64"), iv);
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(ciphertext.subarray(-16));
  return Buffer.concat([decipher.update(ciphertext.subarray(0, -16)), decipher.final()]).toString("utf8");
}
