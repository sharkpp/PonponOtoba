import type { Asobiba, Recording, Settings } from "./types";

// Same keys / database name as the single-HTML version: existing data loads as-is.
export const SET_KEY = "ponpon-otoba-settings";
export const SAMPLES_KEY = "ponpon-samples-v";

export function loadSettings(): Settings {
  const settings: Settings = {
    homeLock: "none",
    editLock: "none",
    pinHash: "",
    recDisplay: "normal",
    recIdleSec: 5,
  };
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem(SET_KEY) || "{}"));
  } catch {
    /* keep defaults */
  }
  return settings;
}
export const saveSettings = (s: Settings) =>
  localStorage.setItem(SET_KEY, JSON.stringify(s));

export const pinHashOf = (pin: string) => {
  let h = 5381;
  for (const c of "ponpon:" + pin) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return String(h);
};

let db: IDBDatabase | null = null;
export function openDB(): Promise<void> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("ponpon-otoba", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("asobiba", { keyPath: "id" });
      r.result.createObjectStore("recordings", { keyPath: "id" });
    };
    r.onsuccess = () => {
      db = r.result;
      res();
    };
    r.onerror = () => rej(r.error);
  });
}

function idb<T>(store: string, mode: IDBTransactionMode, fn: (st: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    const tx = db!.transaction(store, mode);
    const rq = fn(tx.objectStore(store));
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
export const dbAllAsobiba = () => idb<Asobiba[]>("asobiba", "readonly", (st) => st.getAll());
export const dbAllRecordings = () => idb<Recording[]>("recordings", "readonly", (st) => st.getAll());
export const dbPutAsobiba = (v: Asobiba) => idb("asobiba", "readwrite", (st) => st.put(v));
export const dbPutRecording = (v: Recording) => idb("recordings", "readwrite", (st) => st.put(v));
export const dbDel = (s: "asobiba" | "recordings", k: string) =>
  idb(s, "readwrite", (st) => st.delete(k));
