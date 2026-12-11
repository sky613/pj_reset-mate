import "server-only";
import { z } from "zod";

const optional = (value: unknown) => value === "" ? undefined : value;
const key = z.string().refine((value) => /^[A-Za-z0-9+/]{43}=$/.test(value) && Buffer.from(value, "base64").length === 32);
const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.preprocess(optional, z.url().optional()),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.preprocess(optional, z.string().min(1).optional()),
  SUPABASE_SERVICE_ROLE_KEY: z.preprocess(optional, z.string().min(1).optional()),
  RESET_MATE_SITE_URL: z.preprocess(optional, z.url().optional()),
  TEXT_ENCRYPTION_KEY: z.preprocess(optional, key.optional()),
  TEXT_ENCRYPTION_KEY_VERSION: z.preprocess(optional, z.coerce.number().int().positive().default(1)),
  TEXT_ENCRYPTION_PREVIOUS_KEYS: z.preprocess(optional, z.string().optional()),
  UPSTASH_REDIS_REST_URL: z.preprocess(optional, z.url().optional()),
  UPSTASH_REDIS_REST_TOKEN: z.preprocess(optional, z.string().min(1).optional()),
});

export function getEnv() {
  const result = schema.safeParse(process.env);
  if (!result.success) throw new Error("Invalid server environment configuration");
  return result.data;
}

export function parsePreviousKeys(input: string | undefined) {
  const keys: unknown = input ? JSON.parse(input) : {};
  return z.record(z.string().regex(/^[1-9]\d*$/), key).parse(keys);
}
