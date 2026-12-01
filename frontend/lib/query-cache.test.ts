import { beforeEach, expect, test } from "vitest";
import { clearCache, readCache, writeCache } from "@/lib/query-cache";

beforeEach(() => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    },
  });
  Object.defineProperty(window.localStorage, "length", { value: 0 });
  clearCache();
});

test("write then read returns the value; unknown key is a miss", () => {
  writeCache("a", { n: 1 });
  expect(readCache("a")).toEqual({ n: 1 });
  expect(readCache("b")).toBeUndefined();
});

test("clearCache(key) removes only that key", () => {
  writeCache("a", 1);
  writeCache("b", 2);
  clearCache("a");
  expect(readCache("a")).toBeUndefined();
  expect(readCache("b")).toBe(2);
});
