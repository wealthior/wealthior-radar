/**
 * Browser storage for preferences and the watchlist.
 *
 * Storage can be unavailable: private windows, blocked cookies or a full
 * quota. Reads then fall back to a default and writes report failure, so the
 * app keeps working for the session.
 */

const PREFIX = 'wr3:';

export function readSetting<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(PREFIX + key);
    return stored === null ? fallback : ((JSON.parse(stored) as T) ?? fallback);
  } catch {
    return fallback;
  }
}

export function writeSetting(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const DATABASE = 'wealthior-radar';
const STORE = 'lists';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Read or write one list in IndexedDB. Rejects when the database cannot be used. */
async function list(key: string, items?: unknown[]): Promise<unknown[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, items ? 'readwrite' : 'readonly');
    const store = transaction.objectStore(STORE);
    const request = items ? store.put(items, key) : store.get(key);
    transaction.oncomplete = () => {
      database.close();
      const result = items ?? request.result;
      resolve(Array.isArray(result) ? result : []);
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

export const readList = (key: string) => list(key);
export const writeList = (key: string, items: unknown[]) => list(key, items);
