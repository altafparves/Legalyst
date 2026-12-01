// Small cache for read-mostly API results (checklist, document list): memory first, then
// localStorage, so switching tabs or reloading does not call the API again. Keys must include
// everything the result depends on (KBLI, description, ...), so a changed profile is a miss.
const PREFIX = "legalyst:cache:v1:";
const mem = new Map<string, unknown>();

export function readCache<T>(key: string): T | undefined {
  if (mem.has(key)) return mem.get(key) as T;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw) {
      const value = JSON.parse(raw) as T;
      mem.set(key, value);
      return value;
    }
  } catch {
    // storage blocked or corrupt entry: behave as a miss
  }
  return undefined;
}

export function writeCache<T>(key: string, value: T): void {
  mem.set(key, value);
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // quota or private mode: memory cache still works
  }
}

export function clearCache(key?: string): void {
  try {
    if (key) {
      mem.delete(key);
      window.localStorage.removeItem(PREFIX + key);
      return;
    }
    mem.clear();
    for (const k of Object.keys(window.localStorage)) {
      if (k.startsWith(PREFIX)) window.localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}
