import type { Completion, PlanMode, Preferences } from "./schema";

export type Recent = { id: string; at: string; emotions: string[]; mode: PlanMode; activities: string[] };
export type Account = {
  id: string; email: string; ageConfirmed: boolean; balance: number | null;
  pauseUntil: string | null; preferences: Preferences; recent: Recent[];
};
export type ProfileResponse = { configured: boolean; account: Account | null };

export async function requestJson<T>(path: string, method = "GET", payload?: unknown): Promise<T> {
  const response = await fetch(path, {
    method, cache: "no-store",
    headers: payload === undefined ? undefined : { "Content-Type": "application/json" },
    body: payload === undefined ? undefined : JSON.stringify(payload),
    signal: AbortSignal.timeout(12_000),
  }).catch(() => { throw new Error("연결 상태를 확인하고 다시 시도해 주세요."); });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error?.message ?? "잠시 후 다시 시도해 주세요.");
  return result as T;
}

type GuestRecord = { id: string; at: string; expiresAt: number | null; completion: Completion };
const storeName = "resets";
function openGuestDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("reset-mate", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact<T>(action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openGuestDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      const request = action(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
    });
  } finally {
    db.close();
  }
}

export function recordPayload(record: Completion, retainText: boolean): Completion {
  const saveText = retainText && record.input.retention !== "none" && record.input.eventText.trim();
  return {
    ...record,
    input: { ...record.input, eventText: saveText ? record.input.eventText : "", retention: saveText ? record.input.retention : "none" },
  };
}

export async function saveGuestReset(record: Completion) {
  const now = Date.now();
  const value: GuestRecord = {
    id: record.id, at: new Date(now).toISOString(),
    expiresAt: record.input.retention === "30d" && record.input.eventText.trim() ? now + 30 * 86_400_000 : null,
    completion: recordPayload(record, true),
  };
  await transact((store) => store.put(value));
}

export async function guestRecords() {
  const results = await transact<GuestRecord[]>((store) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const now = Date.now();
      for (const record of request.result as GuestRecord[]) {
        if (record.expiresAt !== null && record.expiresAt <= now) {
          record.expiresAt = null;
          record.completion = recordPayload(record.completion, false);
          store.put(record);
        }
      }
    };
    return request;
  });
  return results.sort((a, b) => b.at.localeCompare(a.at));
}

export async function deleteGuestRecord(id: string) {
  await transact((store) => store.delete(id));
}

export function recentFromGuest(records: GuestRecord[]): Recent[] {
  return records.slice(0, 3).map(({ id, at, completion }) => ({
    id, at, emotions: completion.input.emotions, mode: completion.mode,
    activities: completion.items.map((item) => item.name),
  }));
}

export function readSetting<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem("reset-mate:" + key);
    return value ? JSON.parse(value) as T : fallback;
  } catch { return fallback; }
}

export function writeSetting(key: string, value: unknown) {
  try { localStorage.setItem("reset-mate:" + key, JSON.stringify(value)); } catch {}
}
