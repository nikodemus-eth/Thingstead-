/**
 * Red-team tests for the SQLite KV store.
 *
 * Tests adversarial inputs: SQL injection via key names, special characters,
 * NULL bytes, empty keys, NOT NULL constraint enforcement, and edge cases
 * in kvSetMany atomicity.
 */

import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { initDb, resetDb, kvGet, kvSet, kvDelete, kvClear, kvSetMany, getDb } from "./sqliteDb.js";

beforeAll(async () => {
  await initDb({ persistToIndexedDB: false });
});

beforeEach(() => {
  resetDb();
});

// ---------------------------------------------------------------------------
// SQL injection via key names
// ---------------------------------------------------------------------------

describe("SQLite KV — SQL injection resistance", () => {
  it("handles key containing SQL injection attempt", () => {
    const maliciousKey = "'; DROP TABLE kv; --";
    kvSet(maliciousKey, "safe-value");
    expect(kvGet(maliciousKey)).toBe("safe-value");
    // Table should still exist
    expect(kvGet("test")).toBe(null);
  });

  it("handles key containing SQL UNION injection", () => {
    const key = "key' UNION SELECT value FROM meta WHERE '1'='1";
    kvSet(key, "data");
    expect(kvGet(key)).toBe("data");
  });

  it("handles value containing SQL injection attempt", () => {
    kvSet("normal-key", "'); DROP TABLE kv; --");
    expect(kvGet("normal-key")).toBe("'); DROP TABLE kv; --");
  });
});

// ---------------------------------------------------------------------------
// Special characters in keys and values
// ---------------------------------------------------------------------------

describe("SQLite KV — special characters", () => {
  it("handles keys with NULL bytes", () => {
    const key = "key\x00with\x00nulls";
    kvSet(key, "value");
    expect(kvGet(key)).toBe("value");
  });

  it("handles keys with newlines and tabs", () => {
    const key = "key\nwith\nnewlines\tand\ttabs";
    kvSet(key, "value");
    expect(kvGet(key)).toBe("value");
  });

  it("handles keys with unicode characters", () => {
    const key = "key-\u{1F600}-\u{1F4A9}-emoji";
    kvSet(key, "value");
    expect(kvGet(key)).toBe("value");
  });

  it("handles empty string key", () => {
    kvSet("", "empty-key-value");
    expect(kvGet("")).toBe("empty-key-value");
  });

  it("handles values with unicode and emoji", () => {
    const value = '{"name": "Test \u{1F600}", "data": "\u00E9\u00E8\u00EA"}';
    kvSet("unicode-test", value);
    expect(kvGet("unicode-test")).toBe(value);
  });

  it("handles very long keys (1000+ chars)", () => {
    const longKey = "k".repeat(1000);
    kvSet(longKey, "long-key-value");
    expect(kvGet(longKey)).toBe("long-key-value");
  });

  it("handles large values (1MB JSON)", () => {
    const largeArray = Array.from({ length: 10000 }, (_, i) => ({ id: i, data: "x".repeat(100) }));
    const largeValue = JSON.stringify(largeArray);
    kvSet("large-value", largeValue);
    const retrieved = kvGet("large-value");
    expect(retrieved).toBe(largeValue);
    expect(JSON.parse(retrieved)).toHaveLength(10000);
  });
});

// ---------------------------------------------------------------------------
// NOT NULL constraint enforcement
// ---------------------------------------------------------------------------

describe("SQLite KV — NOT NULL constraint enforcement", () => {
  it("rejects null value in kvSet", () => {
    expect(() => kvSet("key", null)).toThrow();
  });

  it("rejects undefined value in kvSet", () => {
    // better-sqlite3 converts undefined to null, which violates NOT NULL
    expect(() => kvSet("key", undefined)).toThrow();
  });

  it("rejects null value in kvSetMany", () => {
    expect(() => {
      kvSetMany([
        { key: "a", value: "valid" },
        { key: "b", value: null },
      ]);
    }).toThrow();
  });
});

// ---------------------------------------------------------------------------
// kvSetMany atomicity under failure
// ---------------------------------------------------------------------------

describe("SQLite KV — kvSetMany atomicity", () => {
  it("rolls back all entries when one fails NOT NULL constraint", () => {
    // Pre-populate to verify rollback
    kvSet("existing", "before");

    expect(() => {
      kvSetMany([
        { key: "new-a", value: "value-a" },
        { key: "new-b", value: null }, // This should fail
        { key: "new-c", value: "value-c" },
      ]);
    }).toThrow();

    // None of the new entries should exist
    expect(kvGet("new-a")).toBe(null);
    expect(kvGet("new-c")).toBe(null);
    // Existing data should be untouched
    expect(kvGet("existing")).toBe("before");
  });

  it("handles empty entries array without error", () => {
    kvSetMany([]);
    // Should not throw
  });

  it("handles single entry in kvSetMany", () => {
    kvSetMany([{ key: "solo", value: "single" }]);
    expect(kvGet("solo")).toBe("single");
  });

  it("handles large batch (1000 entries) atomically", () => {
    const entries = Array.from({ length: 1000 }, (_, i) => ({
      key: `batch-${i}`,
      value: `value-${i}`,
    }));
    kvSetMany(entries);
    expect(kvGet("batch-0")).toBe("value-0");
    expect(kvGet("batch-999")).toBe("value-999");
  });
});

// ---------------------------------------------------------------------------
// Delete and clear edge cases
// ---------------------------------------------------------------------------

describe("SQLite KV — delete and clear edge cases", () => {
  it("kvDelete on non-existent key is a no-op", () => {
    // Should not throw
    kvDelete("nonexistent-key");
  });

  it("kvClear removes all data", () => {
    kvSet("a", "1");
    kvSet("b", "2");
    kvClear();
    expect(kvGet("a")).toBe(null);
    expect(kvGet("b")).toBe(null);
  });

  it("kvGet returns null for missing key (not undefined)", () => {
    const result = kvGet("definitely-not-here");
    expect(result).toBe(null);
    expect(result).not.toBe(undefined);
  });
});

// ---------------------------------------------------------------------------
// getDb guard
// ---------------------------------------------------------------------------

describe("SQLite KV — initialization guard", () => {
  it("getDb returns a valid database handle after init", () => {
    const handle = getDb();
    expect(handle).toBeDefined();
    expect(typeof handle.prepare).toBe("function");
  });
});

// ---------------------------------------------------------------------------
// Key overwrite behavior
// ---------------------------------------------------------------------------

describe("SQLite KV — key overwrite (INSERT OR REPLACE)", () => {
  it("overwrites existing value for same key", () => {
    kvSet("key", "original");
    kvSet("key", "updated");
    expect(kvGet("key")).toBe("updated");
  });

  it("kvSetMany overwrites existing values", () => {
    kvSet("key", "original");
    kvSetMany([{ key: "key", value: "batch-updated" }]);
    expect(kvGet("key")).toBe("batch-updated");
  });
});
