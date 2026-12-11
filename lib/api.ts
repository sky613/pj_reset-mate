import "server-only";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { getEnv } from "@/lib/env";
import { logError } from "@/lib/logger";
import { accountClient, adminClient } from "@/lib/supabase/server";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export function api(handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    try {
      if (!["GET", "HEAD"].includes(request.method)) {
        const origin = request.headers.get("origin");
        const host = request.headers.get("host");
        if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== new URL(request.url).origin && new URL(origin).host !== host)) {
          throw new ApiError(403, "FORBIDDEN", "이 요청을 처리할 수 없어요.");
        }
      }
      const response = await handler(request);
      response.headers.set("Cache-Control", "no-store");
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        return NextResponse.json({ error: { code: error.code, message: error.message } }, {
          status: error.status, headers: { "Cache-Control": "no-store" },
        });
      }
      logError("api_failure", { method: request.method, path: new URL(request.url).pathname });
      return NextResponse.json({ error: { code: "INTERNAL", message: "잠시 후 다시 시도해 주세요." } }, {
        status: 500, headers: { "Cache-Control": "no-store" },
      });
    }
  };
}

export async function body<T>(request: Request, schema: z.ZodType<T>) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json") || !request.body) {
    throw new ApiError(400, "INVALID_INPUT", "입력 내용을 확인해 주세요.");
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let input = "";
  let parsed: unknown;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 64 * 1024) {
        await reader.cancel();
        throw new ApiError(413, "TOO_LARGE", "입력이 너무 길어요.");
      }
      input += decoder.decode(value, { stream: true });
    }
    parsed = JSON.parse(input + decoder.decode());
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "INVALID_INPUT", "입력 내용을 확인해 주세요.");
  } finally {
    reader.releaseLock();
  }
  const result = schema.safeParse(parsed);
  if (!result.success) throw new ApiError(400, "INVALID_INPUT", "입력 내용을 확인해 주세요.");
  return result.data;
}

const windows = new Map<string, { hits: number; expires: number }>();
const consume = "local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n";

export async function rateLimit(request: Request, scope: string, limit: number, account?: string) {
  const address = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-real-ip") ?? "local";
  const key = "reset-mate:" + scope + ":" + createHash("sha256").update(account ?? address).digest("hex");
  const env = getEnv();
  let allowed: boolean | undefined;
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const response = await fetch(env.UPSTASH_REDIS_REST_URL, {
        method: "POST",
        headers: { Authorization: "Bearer " + env.UPSTASH_REDIS_REST_TOKEN, "Content-Type": "application/json" },
        body: JSON.stringify(["EVAL", consume, 1, key, 60]),
        signal: AbortSignal.timeout(2500),
      });
      if (response.ok) {
        const { result } = await response.json();
        if (typeof result === "number") allowed = result <= limit;
      }
    } catch {
      // Use the database limiter when Redis is unavailable.
    }
  }
  const admin = allowed === undefined ? adminClient() : null;
  if (admin) {
    const { data, error } = await admin.rpc("consume_api_rate", { p_key: key, p_limit: limit, p_window: 60 });
    if (!error && typeof data === "boolean") allowed = data;
  }
  if (allowed === undefined) {
    const now = Date.now();
    for (const [entry, value] of windows) {
      if (value.expires <= now) windows.delete(entry);
    }
    let value = windows.get(key);
    if (!value) {
      value = { hits: 0, expires: now + 60_000 };
      if (windows.size >= 2_000) throw new ApiError(429, "RATE_LIMIT", "잠시 후 다시 시도해 주세요.");
      windows.set(key, value);
    }
    allowed = ++value.hits <= limit;
  }
  if (!allowed) throw new ApiError(429, "RATE_LIMIT", "잠시 후 다시 시도해 주세요.");
}

export async function requireAccount() {
  const client = await accountClient();
  if (!client) throw new ApiError(503, "ACCOUNT_UNAVAILABLE", "계정 기능이 아직 연결되지 않았어요.");
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) throw new ApiError(401, "UNAUTHORIZED", "로그인해 주세요.");
  return { client, user };
}

export function requireAdmin() {
  const admin = adminClient();
  if (!admin) throw new ApiError(503, "ACCOUNT_UNAVAILABLE", "계정 저장 기능이 연결되지 않았어요.");
  return admin;
}
