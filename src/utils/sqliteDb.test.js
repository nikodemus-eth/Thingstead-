import { describe, it, expect, beforeEach, beforeAll } from "vitest";
import { initDb, resetDb, kvGet, kvSet, kvDelete, kvClear, kvSetMany } from "./sqliteDb.js";

beforeAll(async () => {
  await initDb({ persistToIndexedDB: false });
});

describe("sqliteDb", () => {
  beforeEach(() => {
    resetDb();
  });

  describe("kvGet / kvSet", () => {
    it("returns null for missing key", () => {
      expect(kvGet("nonexistent")).toBeNull();
    });

    it("round-trips a string value", () => {
      kvSet("key1", "value1");
      expect(kvGet("key1")).toBe("value1");
    });

    it("overwrites existing key", () => {
      kvSet("key1", "old");
      kvSet("key1", "new");
      expect(kvGet("key1")).toBe("new");
    });
  });

  describe("kvDelete", () => {
    it("removes an existing key", () => {
      kvSet("key1", "value1");
      kvDelete("key1");
      expect(kvGet("key1")).toBeNull();
    });

    it("is a no-op for missing key", () => {
      kvDelete("nonexistent"); // should not throw
    });
  });

  describe("kvClear", () => {
    it("removes all keys", () => {
      kvSet("a", "1");
      kvSet("b", "2");
      kvClear();
      expect(kvGet("a")).toBeNull();
      expect(kvGet("b")).toBeNull();
    });
  });

  describe("kvSetMany", () => {
    it("writes multiple keys atomically", () => {
      kvSetMany([
        { key: "k1", value: "v1" },
        { key: "k2", value: "v2" },
      ]);
      expect(kvGet("k1")).toBe("v1");
      expect(kvGet("k2")).toBe("v2");
    });

    it("is atomic — partial failure rolls back all", () => {
      kvSet("existing", "before");
      try {
        kvSetMany([
          { key: "existing", value: "after" },
          { key: "bad", value: null }, // NOT NULL violation
        ]);
      } catch {
        // expected
      }
      expect(kvGet("existing")).toBe("before");
    });
  });

  describe("resetDb", () => {
    it("clears all data and recreates schema", () => {
      kvSet("k1", "v1");
      resetDb();
      expect(kvGet("k1")).toBeNull();
      kvSet("k2", "v2");
      expect(kvGet("k2")).toBe("v2");
    });
  });

  describe("localStorage migration", () => {
    it("migrates cpmai-* keys from localStorage to SQLite", async () => {
      localStorage.setItem("cpmai-project-index", '{"projects":{}}');
      localStorage.setItem("cpmai-project-p1", '{"current":{"id":"p1"}}');
      localStorage.setItem("unrelated-key", "should-stay");

      await initDb({ persistToIndexedDB: false });

      expect(kvGet("cpmai-project-index")).toBe('{"projects":{}}');
      expect(kvGet("cpmai-project-p1")).toBe('{"current":{"id":"p1"}}');
      expect(localStorage.getItem("cpmai-project-index")).toBeNull();
      expect(localStorage.getItem("cpmai-project-p1")).toBeNull();
      expect(localStorage.getItem("unrelated-key")).toBe("should-stay");
    });

    it("migration is idempotent on re-init", async () => {
      localStorage.setItem("cpmai-test", "from-localstorage");
      await initDb({ persistToIndexedDB: false });
      expect(kvGet("cpmai-test")).toBe("from-localstorage");
    });
  });
});
