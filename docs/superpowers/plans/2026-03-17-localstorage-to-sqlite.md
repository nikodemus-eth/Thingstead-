# localStorage to Client-Side SQLite — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace browser localStorage with client-side SQLite (in-memory, synced to IndexedDB) while keeping the storage API synchronous and all consumers unchanged.

**Architecture:** New `sqliteDb.js` module owns the SQLite instance (WASM in browser, `better-sqlite3` in Node/tests). `storage.js` internals rewired from `localStorage.*` calls to `kv*` calls. One async `initDb()` in `main.jsx` before render. Automatic localStorage migration on first load.

**Tech Stack:** `@sqlite.org/sqlite-wasm` (browser), `better-sqlite3` (Node/test), IndexedDB (persistence), Vite/rolldown-vite (bundler)

**Spec:** `docs/superpowers/specs/2026-03-17-localstorage-to-sqlite-design.md`

---

## Chunk 1: Foundation — sqliteDb.js + Tests

### Task 1: Install Dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install production and dev dependencies**

Run:
```
npm install @sqlite.org/sqlite-wasm
npm install --save-dev better-sqlite3
```

- [ ] **Step 2: Verify installation**

Run:
```
node -e "require('better-sqlite3')"
```

Expected: no error (native addon loads).

- [ ] **Step 3: Commit**

```
git add package.json package-lock.json
git commit -m "chore: add @sqlite.org/sqlite-wasm and better-sqlite3 dependencies"
```

---

### Task 2: Create sqliteDb.js — Core KV Operations (TDD)

**Files:**
- Create: `src/utils/sqliteDb.js`
- Create: `src/utils/sqliteDb.test.js`

- [ ] **Step 1: Write failing tests for KV operations**

Create `src/utils/sqliteDb.test.js` with these test cases:

```js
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
});
```

- [ ] **Step 2: Run tests to confirm they fail**

Run: `npx vitest run src/utils/sqliteDb.test.js`
Expected: FAIL — module `./sqliteDb.js` does not exist.

- [ ] **Step 3: Implement sqliteDb.js with better-sqlite3 backend**

Create `src/utils/sqliteDb.js`. Key structure:

- `IS_NODE` detection via `process.versions.node`
- Module-level `db = null`, `opts = {}`, `flushTimer = null`
- Constants: `FLUSH_DELAY_MS = 2000`, `IDB_DB_NAME = "thingstead-storage"`, `IDB_STORE_NAME = "blobs"`, `IDB_KEY = "thingstead-sqlite-db-v1"`
- `SCHEMA_SQL` creates `kv` and `meta` tables
- `runSchema(database)` executes SCHEMA_SQL
- IndexedDB helpers: `openIdb()`, `loadBytesFromIdb()`, `saveBytesToIdb(bytes)` — browser only, wrapped in try/catch
- `scheduleFlush()` — debounces `persistToIndexedDB()` at 2s; no-op in Node or when `opts.persistToIndexedDB === false`
- `persistToIndexedDB()` — async, exports DB bytes via `db.export()`, writes to IndexedDB
- `migrateFromLocalStorage(database)` — iterates localStorage for `cpmai-*` keys, inserts into `kv` table in a transaction, clears migrated keys, sets meta flag `migrated_from_localstorage`
- `initDb(initOpts)` — async. In Node: `import("better-sqlite3")`, open `:memory:`, `runSchema`, `migrateFromLocalStorage`. In browser: `import("@sqlite.org/sqlite-wasm")`, try restore from IndexedDB, else open fresh DB, `runSchema`, `migrateFromLocalStorage`, register `beforeunload` listener.
- `getDb()` — sync, throws if `db` is null
- `kvGet(key)` — `SELECT value FROM kv WHERE key = ?` → `.get(key)`, returns `row.value` or `null`
- `kvSet(key, value)` — `INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)` → `.run(key, value)`, calls `scheduleFlush()`
- `kvDelete(key)` — `DELETE FROM kv WHERE key = ?` → `.run(key)`, calls `scheduleFlush()`
- `kvClear()` — `DELETE FROM kv; DELETE FROM meta`
- `kvSetMany(entries)` — `BEGIN`, loop `INSERT OR REPLACE`, `COMMIT` (or `ROLLBACK` on error), calls `scheduleFlush()`
- `resetDb()` — `DELETE FROM kv; DELETE FROM meta`

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/sqliteDb.test.js`
Expected: All tests PASS.

- [ ] **Step 5: Commit**

```
git add src/utils/sqliteDb.js src/utils/sqliteDb.test.js
git commit -m "feat: add sqliteDb module with better-sqlite3 backend and KV tests"
```

---

### Task 3: Add localStorage Migration Tests

**Files:**
- Modify: `src/utils/sqliteDb.test.js`

- [ ] **Step 1: Add migration tests to sqliteDb.test.js**

Append inside the `describe("sqliteDb", ...)` block:

```js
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
```

- [ ] **Step 2: Run tests**

Run: `npx vitest run src/utils/sqliteDb.test.js`
Expected: All tests PASS.

- [ ] **Step 3: Commit**

```
git add src/utils/sqliteDb.test.js
git commit -m "test: add localStorage migration tests for sqliteDb"
```

---

## Chunk 2: Rewire storage.js + Update Consumers

### Task 4: Rewire storage.js Internals

**Files:**
- Modify: `src/utils/storage.js`

- [ ] **Step 1: Replace storage.js with SQLite-backed implementation**

Rewrite `src/utils/storage.js` to:
- Import `{ kvGet, kvSet, kvDelete, kvSetMany, getDb }` from `"./sqliteDb.js"`
- Import `{ migrateProject }` from `"../migrations/index.js"`
- Keep constants: `PROJECT_INDEX_KEY = "cpmai-project-index"`, `SETTINGS_KEY = "cpmai-settings"`
- Remove: `TX_KEY`, `didRecover`, `rawSetItem`, `rawGetItem`, `rawRemoveItem`, `recoverPendingTransactionOnce`, `atomicSetMany`
- `safeSetItem(key, value)` — try `kvSet(key, JSON.stringify(value))`, return true/false
- `safeGetItem(key)` — try `kvGet(key)`, parse JSON, return parsed or null
- All exported functions unchanged: `saveProjectIndex`, `loadProjectIndex`, `saveProject`, `loadProject`, `deleteProject`, `saveSettings`, `loadSettings`, `saveProjectAndIndex`, `deleteProjectAndIndex`, `getStorageUsage`
- `deleteProject` — calls `kvDelete(...)` instead of `rawRemoveItem`
- `saveProjectAndIndex` — calls `kvSetMany([...])` instead of `atomicSetMany`
- `deleteProjectAndIndex` — calls `kvSetMany` for the index write, then `kvDelete` for the project key
- `getStorageUsage` — uses `getDb().prepare("SELECT COALESCE(SUM((LENGTH(key) + LENGTH(value)) * 2), 0) AS total_bytes FROM kv WHERE key LIKE 'cpmai-%'").get()`. Returns `estimatedLimitMB: 50` instead of 5.

- [ ] **Step 2: Run existing storage tests**

Run: `npx vitest run src/utils/storage.test.js`
Expected: All 13 tests PASS.

- [ ] **Step 3: Commit**

```
git add src/utils/storage.js
git commit -m "feat: rewire storage.js from localStorage to sqliteDb KV backend"
```

---

### Task 5: Update test setup.js

**Files:**
- Modify: `src/test/setup.js`

- [ ] **Step 1: Add initDb and resetDb to test setup**

At the top of `src/test/setup.js`, add imports:
```js
import { initDb, resetDb } from "../utils/sqliteDb.js";
```

Add after `hasDom` declaration:
```js
beforeAll(async () => {
  await initDb({ persistToIndexedDB: false });
});
```

Update the existing `beforeEach` to call `resetDb()` first:
```js
beforeEach(() => {
  resetDb();
  if (hasDom && typeof globalThis.localStorage?.clear === "function") {
    globalThis.localStorage.clear();
  }
});
```

Remove the duplicate/old localStorage-only `beforeEach` if one exists after the polyfill block.

- [ ] **Step 2: Run full test suite**

Run: `npx vitest run`
Expected: All tests PASS (526 existing + new sqliteDb tests).

- [ ] **Step 3: Commit**

```
git add src/test/setup.js
git commit -m "test: wire initDb/resetDb into test setup for SQLite-backed storage"
```

---

### Task 6: Update projectIntegrity.js

**Files:**
- Modify: `src/utils/projectIntegrity.js`

- [ ] **Step 1: Replace localStorage calls with kvGet/kvSet**

Add import at top:
```js
import { kvGet, kvSet } from "./sqliteDb.js";
```

Replace line 37 (`localStorage.getItem`):
```js
const raw = kvGet(SIGNING_KEYPAIR_STORAGE_KEY);
```

Replace lines 70-73 (`localStorage.setItem`):
```js
kvSet(
  SIGNING_KEYPAIR_STORAGE_KEY,
  JSON.stringify({ v: 1, created_at: new Date().toISOString(), privateJwk, publicJwk })
);
```

Remove the `try/catch` wrapper around the `kvSet` call (keep it if you want graceful degradation, but `kvSet` already handles errors internally).

- [ ] **Step 2: Run full test suite**

Run: `npx vitest run`
Expected: All tests PASS.

- [ ] **Step 3: Commit**

```
git add src/utils/projectIntegrity.js
git commit -m "refactor: use sqliteDb KV for signing keypair storage"
```

---

### Task 7: Update main.jsx with initDb

**Files:**
- Modify: `src/main.jsx`

- [ ] **Step 1: Wrap render in initDb**

Replace `src/main.jsx`:
- Import `{ initDb }` from `'./utils/sqliteDb.js'`
- Import styles eagerly (theme.css, index.css)
- Create root, render a loading message
- Call `initDb()`, then dynamic `import('./App.jsx')`, then render `<App />`
- In `.catch()`, render error message: "Storage engine failed to initialize. Please use a modern browser with WebAssembly support." with error details in a `<details>` element.

- [ ] **Step 2: Verify build succeeds**

Run: `npm run build`
Expected: Build completes without errors.

- [ ] **Step 3: Commit**

```
git add src/main.jsx
git commit -m "feat: initialize SQLite before app render with loading/error states"
```

---

## Chunk 3: Vite Config + Final Verification

### Task 8: Configure Vite for WASM

**Files:**
- Modify: `vite.config.js`

- [ ] **Step 1: Add WASM exclusion and asset configuration**

In `vite.config.js`, add to the `defineConfig` object:
```js
optimizeDeps: {
  exclude: ["@sqlite.org/sqlite-wasm"],
},
assetsInclude: ["**/*.wasm"],
```

- [ ] **Step 2: Verify build succeeds**

Run: `npm run build`
Expected: Build completes. WASM file is included in dist output.

- [ ] **Step 3: Commit**

```
git add vite.config.js
git commit -m "chore: configure Vite for @sqlite.org/sqlite-wasm WASM asset handling"
```

---

### Task 9: Full Test Suite Verification

**Files:** None (verification only)

- [ ] **Step 1: Run complete test suite**

Run: `npx vitest run`
Expected: All tests PASS (526 existing + ~12 new sqliteDb tests).

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: No lint errors.

- [ ] **Step 3: Run build**

Run: `npm run build`
Expected: Clean build.

- [ ] **Step 4: Verify the dev server starts**

Run: `npm run build` then start server briefly to check it binds.
Expected: "Thingstead server listening on http://127.0.0.1:4173"

---

### Task 10: Update Logs and Final Commit

**Files:**
- Modify: `CODING_LOG.md`
- Modify: `LESSONS_LEARNED.md`

- [ ] **Step 1: Update CODING_LOG.md**

Append a new `## 2026-03-17: localStorage to Client-Side SQLite` entry documenting:
- What was done (localStorage replaced with @sqlite.org/sqlite-wasm via KV table)
- Files created: `src/utils/sqliteDb.js`, `src/utils/sqliteDb.test.js`
- Files modified: `src/utils/storage.js`, `src/utils/projectIntegrity.js`, `src/main.jsx`, `src/test/setup.js`, `vite.config.js`, `package.json`
- Key decisions (KV model, sync adapter, better-sqlite3 for tests, IndexedDB persistence, auto migration)
- Test results

- [ ] **Step 2: Update LESSONS_LEARNED.md**

Add sections:
- **Environment Branching for Isomorphic Storage** — browser WASM vs Node native behind same sync API
- **KV Table as Migration Strategy** — get SQLite benefits without normalizing JSON-blob apps
- **Debounced IndexedDB Persistence** — serialize whole DB on write, same risk profile as old auto-save

- [ ] **Step 3: Commit**

```
git add CODING_LOG.md LESSONS_LEARNED.md
git commit -m "docs: update coding log and lessons learned for SQLite migration"
```
