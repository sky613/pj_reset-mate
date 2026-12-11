import "server-only";

const sensitive = /event.?text|custom.?emotion|ciphertext|authorization|password|cookie|secret|token|request.?body/i;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
      key, sensitive.test(key) ? "[REDACTED]" : redact(entry),
    ]));
  }
  return value;
}

export function logError(event: string, fields: Record<string, unknown> = {}) {
  console.error(JSON.stringify({ ...redact(fields) as object, event }));
}
