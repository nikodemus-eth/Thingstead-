# Design: localStorage to Client-Side SQLite Migration

**Date:** 2026-03-17
**Status:** Approved

## Summary

Replace browser `localStorage` with client-side SQLite (`@sqlite.org/sqlite-wasm`) as the persistence backend for Thingstead+. The SQLite database runs in-memory with synchronous access, preserving the existing synchronous storage API. Persistence is handled by debounced serialization to IndexedDB. Existing localStorage data is automatically migrated on first load.

## Decisions

- **Client-side SQLite** (not server-side) — preserves local-first sovereignty
- **`@sqlite.org/sqlite-wasm`** — official SQLite WASM build, best long-term support
- **Synchronous in-memory adapter** (Approach 2) — zero changes to storage consumers
- **Automatic one-time migration** from localStorage on first load
- **`better-sqlite3`** as Node-side stand-in for vitest tests

## Architecture

### New Module: `src/utils/sqliteDb.js`

Owns the SQLite instance. Exposes synchronous KV operations after one-time async init.

**Schema:**

```sql
CREATE TABLE IF NOT EXISTS kv (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

Key-value model (not normalized relational) because the entire app — reducer, undo/redo, integrity signing, import/export — works with whole-project JSON blobs. Normalizing would require rewriting all business logic for no user-facing benefit.

**Exports:**

| Function | Sync/Async | Description |
|---|---|---|
| `initDb(opts?)` | async | Load WASM, open DB, restore from IndexedDB, migrate localStorage |
| `getDb()` | sync | Returns initialized DB handle; throws if not init'd |
| `kvGet(key)` | sync | `SELECT value FROM kv WHERE key = ?` → `string \| null` |
| `kvSet(key, value)` | sync | `INSERT OR REPLACE INTO kv ...` + schedule flush |
| `kvDelete(key)` | sync | `DELETE FROM kv WHERE key = ?` + schedule flush |
| `kvClear()` | sync | `DELETE FROM kv` (tests) |
| `kvSetMany(entries)` | sync | `BEGIN/COMMIT` wrapped batch insert + schedule flush |
| `persistToIndexedDB()` | async | Serialize DB → write bytes to IndexedDB |
| `resetDb()` | sync | Drop all data, re-run schema (tests) |

**Environment branching (internal to module):**

- Browser → `@sqlite.org/sqlite-wasm` (WASM, in-memory)
- Node/vitest → `better-sqlite3` (native, in-memory)

### Changes to `src/utils/storage.js`

Internal rewiring only — all exported function signatures and return types unchanged.

| Old internal | New internal |
|---|---|
| `rawSetItem(key, raw)` → `localStorage.setItem` | → `kvSet(key, raw)` |
| `rawGetItem(key)` → `localStorage.getItem` | → `kvGet(key)` |
| `rawRemoveItem(key)` → `localStorage.removeItem` | → `kvDelete(key)` |
| `atomicSetMany(entries)` → TX_KEY crash recovery | → `kvSetMany(entries)` (SQLite transactions) |
| `recoverPendingTransactionOnce()` | **Deleted** — SQLite transactions make this obsolete |
| `getStorageUsage()` → iterate localStorage | → `SELECT SUM(LENGTH(key)+LENGTH(value)) FROM kv ...` (see Storage Usage section) |
| All `rawRemoveItem(key)` call sites (incl. `deleteProjectAndIndex`) | → `kvDelete(key)` |

### Changes to Other Files

| File | Change |
|---|---|
| `src/main.jsx` | Wrap render in `initDb().then(...)`, show loading indicator |
| `src/utils/projectIntegrity.js` (lines 37, 70) | `localStorage.getItem/setItem` → `kvGet/kvSet` |
| `src/utils/lanSync.js` (line 18) | Leave on `localStorage` — this is a simple feature flag (`thingstead:disableLanSync`) outside the `cpmai-*` data namespace. Not migrated to SQLite; stays as a browser-level escape hatch. |
| `src/test/setup.js` | Add `beforeAll` with `initDb({ persistToIndexedDB: false })`, add `resetDb()` call in `beforeEach`. Keep `localStorage.clear()` for the lanSync flag. |
| `package.json` | Add `@sqlite.org/sqlite-wasm`, add `better-sqlite3` to devDependencies |
| `vite.config.js` | Add `optimizeDeps.exclude: ['@sqlite.org/sqlite-wasm']` and configure WASM asset handling for rolldown-vite. The `.wasm` binary must be served with correct MIME type and accessible URL. |

**Note on test files:** `storage.test.js` and `App.integration.test.jsx` both call `localStorage.clear()` in their `beforeEach`. These calls become harmless no-ops since data now lives in SQLite. Test isolation is guaranteed by the global `resetDb()` call in `setup.js`'s `beforeEach`, which runs before each test file's own `beforeEach`. No changes needed in individual test files.

### Files NOT Changed

- `src/contexts/ProjectContext.jsx`
- `src/components/ProjectList.jsx`
- `src/hooks/useAutoSave.js`
- `src/components/Dashboard.jsx`
- `src/state/projectReducer.js`
- All kernel modules (`src/kernel/*`)
- All plan modules (`src/plans/*`)

## Initialization Flow

```
main.jsx
  └─ initDb()
       ├─ 1. Load WASM, open in-memory DB, CREATE TABLEs
       ├─ 2. Try loadBytes("thingstead-sqlite-db-v1") from IndexedDB
       │    └─ If found: deserialize into DB (replaces empty tables)
       └─ 3. Check localStorage for cpmai-* keys
            └─ If found: copy all to SQLite KV, clear localStorage keys,
               set meta.migrated_from_localstorage = <ISO timestamp>
  └─ render(<App />)
```

## Persistence

- **Trigger:** Every `kvSet`, `kvDelete`, `kvSetMany` schedules a debounced flush (2s delay)
- **Flush:** `sqlite3_js_db_export()` → `Uint8Array` → IndexedDB `put` under key `thingstead-sqlite-db-v1`
- **Tab close:** `beforeunload` listener fires a best-effort flush. IndexedDB writes initiated during `beforeunload` are not guaranteed to complete — browsers may kill the page mid-write. This is an accepted limitation.
- **Crash tolerance:** Up to 2 seconds of data loss from two independent sources: (1) the debounce timer not yet firing, and (2) `beforeunload` flush not completing. This matches the current localStorage auto-save risk profile.

IndexedDB chosen over OPFS because it works in all contexts (main thread, incognito mode) without special headers.

## Storage Usage

`getStorageUsage()` return shape changes semantics but preserves structure:

- `usedBytes` / `usedMB` — computed from SQLite: `SELECT SUM(LENGTH(key) + LENGTH(value)) * 2 FROM kv WHERE key LIKE 'cpmai-%'`
- `estimatedLimitMB` — changes from `5` (localStorage) to `50` (conservative IndexedDB estimate; actual browser quota is much higher but varies by browser and available disk)
- `usagePercent`, `isWarning`, `isCritical` — same formula, recalculated against the new limit
- Return type unchanged: `{ usedBytes, usedMB, estimatedLimitMB, usagePercent, isWarning, isCritical }`

## Error Handling

**`initDb()` failure in `main.jsx`:** If WASM loading fails (network error, CSP blocking, unsupported browser), `main.jsx` renders a static error message: "Storage engine failed to initialize. Please use a modern browser with WebAssembly support." No localStorage fallback — a clean failure is better than silent data loss from a split-brain storage state.

## Testing

- Existing 526 tests pass with setup changes only (no test file modifications needed)
- New test file: `src/utils/sqliteDb.test.js` (11 tests)
  - KV CRUD operations
  - `kvSetMany` atomicity (partial failure rolls back)
  - `resetDb` clears all data
  - localStorage migration: seed localStorage → `initDb()` → verify SQLite has data, localStorage cleared
- `better-sqlite3` provides identical synchronous SQL behavior in Node

### Red Team / Adversarial Tests (added 2026-03-18)

130 additional tests across 5 files covering adversarial edge cases:

- `src/kernel/integrity.redteam.test.js` (25 tests) — tampered hashes, `stableStringify` edge cases (NaN, circular refs, `__proto__`, unicode), structural integrity manipulation
- `src/kernel/ledger.redteam.test.js` (19 tests) — chain tampering, entry deletion/insertion/reordering, timestamp regression attacks, special characters in payloads
- `src/kernel/policy.redteam.test.js` (33 tests) — fail-closed behavior, Unicode whitespace bypass in rationale validation, gate attestation bypass, waiver budget edge cases
- `src/utils/sqliteDb.redteam.test.js` (22 tests) — SQL injection via key names, NULL bytes, emoji, NOT NULL constraint enforcement, atomicity under failure, large payloads
- `src/utils/validation/redteam.test.js` (31 tests) — malicious imports, schema version attacks, referential integrity violations, fail-fast mode

**Bugs discovered:** `resolveConstraint` infinite recursion on unknown paths; zero-width Unicode bypass in waiver rationale validation; strict ISO8601 format rejecting valid timestamps without milliseconds.

## New Dependencies

| Package | Type | Size | Purpose |
|---|---|---|---|
| `@sqlite.org/sqlite-wasm` | production | ~800KB WASM | Browser SQLite engine |
| `better-sqlite3` | devDependency | native addon | Node/test SQLite stand-in |
