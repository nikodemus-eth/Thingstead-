import { vi, beforeAll, beforeEach, expect } from "vitest";
import { initDb, resetDb } from "../utils/sqliteDb.js";

const hasDom = typeof window !== "undefined" && typeof document !== "undefined";

if (hasDom) {
  expect.extend({
    toBeInTheDocument(received) {
      const pass = Boolean(
        received &&
          received.ownerDocument &&
          received.ownerDocument.documentElement.contains(received)
      );
      return {
        pass,
        message: () =>
          pass
            ? "expected element not to be in the document"
            : "expected element to be in the document",
      };
    },
    toBeChecked(received) {
      const pass = Boolean(received?.checked);
      return {
        pass,
        message: () =>
          pass
            ? "expected element not to be checked"
            : "expected element to be checked",
      };
    },
  });
}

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

// Test environments and modern Node builds can expose incompatible localStorage
// globals. Always use a spec-shaped in-memory implementation for DOM tests.
if (hasDom) {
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
  Object.defineProperty(window, "localStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });
}

// Initialize SQLite for tests (one-time load).
beforeAll(async () => {
  if (hasDom) {
    await initDb({ driver: "memory", persistToIndexedDB: false });
  }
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
