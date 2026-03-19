import "@testing-library/jest-dom/vitest";
import "vitest-axe/extend-expect";
import { vi, beforeAll, beforeEach } from "vitest";
import { initDb, resetDb } from "../utils/sqliteDb.js";

const hasDom = typeof window !== "undefined" && typeof document !== "undefined";

// Deterministic, collision-free UUIDs for tests.
// JSDOM/WebCrypto implementations (and some Node versions) can behave inconsistently under test runners.
let uuidCounter = 0;
if (hasDom) {
  if (!globalThis.crypto) {
    Object.defineProperty(globalThis, "crypto", {
      value: {},
      configurable: true,
    });
  }
  globalThis.crypto.randomUUID = () => {
    uuidCounter += 1;
    // UUID-ish shape for any code that expects hyphens; uniqueness is what matters in tests.
    return `00000000-0000-4000-8000-${String(uuidCounter).padStart(12, "0")}`;
  };
}

// JSDOM does not implement this; make it a no-op for tests.
if (hasDom && typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// Vitest 4.x + jsdom 28 can provide localStorage as an empty object with no
// methods.  Polyfill a spec-compliant in-memory implementation so every test
// gets a working localStorage regardless of the jsdom version.
if (hasDom && typeof globalThis.localStorage?.setItem !== "function") {
  const store = new Map();
  const storage = {
    getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem(key, value) { store.set(key, String(value)); },
    removeItem(key) { store.delete(key); },
    clear() { store.clear(); },
    get length() { return store.size; },
    key(index) { return [...store.keys()][index] ?? null; },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });
}

// Initialize SQLite for tests (one-time load).
beforeAll(async () => {
  await initDb({ persistToIndexedDB: false });
});

// Reset SQLite + localStorage state between tests.
beforeEach(() => {
  resetDb();
  if (hasDom && typeof globalThis.localStorage?.clear === "function") {
    globalThis.localStorage.clear();
  }
});

// Prevent JSDOM "Not implemented: window.open" warnings in tests.
globalThis.open = vi.fn(() => null);
if (hasDom) {
  window.open = vi.fn(() => null);
}

// Mock dialogs used by ProjectList
if (hasDom) {
  globalThis.prompt = vi.fn();
  globalThis.confirm = vi.fn(() => true);
}
