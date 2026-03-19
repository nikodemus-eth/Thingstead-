/**
 * SQLite-backed key-value store.
 *
 * Browser: @sqlite.org/sqlite-wasm (in-memory WASM, persisted to IndexedDB)
 * Node/test: better-sqlite3 (in-memory native)
 *
 * All kv* functions are synchronous. Only initDb() is async.
 *
 * IMPORTANT — API differences between the two drivers:
 *   better-sqlite3:            stmt.run(p1,p2)  /  stmt.get(p1)  → row object
 *   @sqlite.org/sqlite-wasm:   db.exec({sql,bind})  /  db.selectObject(sql,[p1])
 * The dbRun / dbGetRow helpers abstract over this.
 */

const IS_NODE =
  typeof globalThis.process !== "undefined" &&
  globalThis.process.versions != null &&
  globalThis.process.versions.node != null;

let db = null;
let sqlite3 = null;          // Browser only — reference to WASM sqlite3 module
let stmtCache = {};          // Node only — prepared statement cache
let opts = {};
let flushTimer = null;
const FLUSH_DELAY_MS = 2000;
const IDB_DB_NAME = "thingstead-storage";
const IDB_STORE_NAME = "blobs";
const IDB_KEY = "thingstead-sqlite-db-v1";

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const SCHEMA_SQL_KV = "CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)";
const SCHEMA_SQL_META = "CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)";

function runSchema(database) {
  database.exec(SCHEMA_SQL_KV);
  database.exec(SCHEMA_SQL_META);
}

// ---------------------------------------------------------------------------
// Cross-driver helpers
// ---------------------------------------------------------------------------
// These abstract over the API differences between better-sqlite3 and
// @sqlite.org/sqlite-wasm oo1 so callers don't need to branch.

function clearStmtCache() {
  stmtCache = {};
}

/**
 * Node: uses a prepared-statement cache for performance.
 * Browser: delegates to db.exec({sql, bind}).
 */
function dbRun(sql, ...params) {
  if (IS_NODE) {
    if (!stmtCache[sql]) stmtCache[sql] = db.prepare(sql);
    stmtCache[sql].run(...params);
  } else {
    db.exec({ sql, bind: params });
  }
}

/**
 * Runs fn inside a transaction.
 * better-sqlite3: db.transaction(fn) returns a wrapper, must call it.
 * WASM oo1:       db.transaction(fn) executes immediately, returns undefined.
 */
function dbTransaction(fn) {
  if (IS_NODE) {
    db.transaction(fn)();
  } else {
    db.transaction(fn);
  }
}

/**
 * Returns a single row as {col: value} or null.
 * Node: stmt.get()  →  row | undefined
 * Browser: db.selectObject()  (throws if 0 rows)
 */
function dbGetRow(sql, ...params) {
  if (IS_NODE) {
    if (!stmtCache[sql]) stmtCache[sql] = db.prepare(sql);
    return stmtCache[sql].get(...params) ?? null;
  }
  try {
    return db.selectObject(sql, params);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// IndexedDB persistence helpers (browser only)
// ---------------------------------------------------------------------------

function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(IDB_STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadBytesFromIdb() {
  try {
    const idb = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE_NAME, "readonly");
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function saveBytesToIdb(bytes) {
  try {
    const idb = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE_NAME, "readwrite");
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.put(bytes, IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Non-fatal — data is still in memory.
  }
}

// ---------------------------------------------------------------------------
// Debounced persistence flush
// ---------------------------------------------------------------------------

function scheduleFlush() {
  if (opts.persistToIndexedDB === false) return;
  if (IS_NODE) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    persistToIndexedDB().catch(() => {});
  }, FLUSH_DELAY_MS);
}

export async function persistToIndexedDB() {
  if (!db || IS_NODE || opts.persistToIndexedDB === false) return;
  try {
    const bytes = sqlite3.capi.sqlite3_js_db_export(db);
    await saveBytesToIdb(bytes);
  } catch {
    // Non-fatal.
  }
}

// ---------------------------------------------------------------------------
// localStorage migration
// ---------------------------------------------------------------------------

function migrateFromLocalStorage() {
  if (typeof localStorage === "undefined") return;
  if (typeof localStorage.key !== "function") return;

  // Check if already migrated.
  const row = dbGetRow("SELECT value FROM meta WHERE key = ?", "migrated_from_localstorage");
  if (row) return;

  const keysToMigrate = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith("cpmai-")) {
      keysToMigrate.push(key);
    }
  }

  if (keysToMigrate.length === 0) return;

  dbTransaction(() => {
    for (const key of keysToMigrate) {
      const value = localStorage.getItem(key);
      if (value !== null) {
        dbRun("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)", key, value);
      }
    }
    dbRun("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", "migrated_from_localstorage", new Date().toISOString());
  });

  // Flush immediately after migration — don't rely on debounce.
  scheduleFlush();

  // Clear migrated keys from localStorage.
  for (const key of keysToMigrate) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Non-fatal.
    }
  }
}

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------

export async function initDb(initOpts = {}) {
  opts = initOpts;
  clearStmtCache();

  if (IS_NODE) {
    const BetterSqlite3 = (await import("better-sqlite3")).default;
    db = new BetterSqlite3(":memory:");
    runSchema(db);
    migrateFromLocalStorage();
    return;
  }

  // Browser — use @sqlite.org/sqlite-wasm
  const { default: sqlite3InitModule } = await import("@sqlite.org/sqlite-wasm");
  sqlite3 = await sqlite3InitModule();
  const oo = sqlite3.oo1;

  // Try restoring from IndexedDB first.
  if (opts.persistToIndexedDB !== false) {
    const bytes = await loadBytesFromIdb();
    if (bytes) {
      db = new oo.DB();
      const p = sqlite3.wasm.allocFromTypedArray(bytes);
      sqlite3.capi.sqlite3_deserialize(
        db.pointer, "main", p, bytes.byteLength, bytes.byteLength,
        sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE |
        sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE
      );
      runSchema(db);
      migrateFromLocalStorage();
      return;
    }
  }

  db = new oo.DB();
  runSchema(db);
  migrateFromLocalStorage();

  // Register beforeunload for best-effort final flush.
  if (opts.persistToIndexedDB !== false) {
    window.addEventListener("beforeunload", () => {
      persistToIndexedDB().catch(() => {});
    });
  }
}

// ---------------------------------------------------------------------------
// Public synchronous KV API
// ---------------------------------------------------------------------------

export function getDb() {
  if (!db) throw new Error("sqliteDb not initialized. Call initDb() first.");
  return db;
}

export function kvGet(key) {
  const row = dbGetRow("SELECT value FROM kv WHERE key = ?", key);
  return row ? row.value : null;
}

export function kvSet(key, value) {
  dbRun("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)", key, value);
  scheduleFlush();
}

export function kvDelete(key) {
  dbRun("DELETE FROM kv WHERE key = ?", key);
  scheduleFlush();
}

export function kvClear() {
  // Parameter-free exec is compatible across both drivers — no adapter needed.
  db.exec("DELETE FROM kv");
  db.exec("DELETE FROM meta");
}

/**
 * Returns the total estimated byte usage for cpmai-* keys.
 * Uses the cross-driver adapter to work in both Node and browser.
 *
 * @returns {number} Total bytes (0 if query fails or DB is empty).
 */
export function kvGetStorageBytes() {
  const row = dbGetRow(
    "SELECT COALESCE(SUM((LENGTH(key) + LENGTH(value)) * 2), 0) AS total_bytes FROM kv WHERE key LIKE 'cpmai-%'"
  );
  return row?.total_bytes ?? 0;
}

export function kvSetMany(entries) {
  dbTransaction(() => {
    for (const entry of entries) {
      dbRun("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)", entry.key, entry.value);
    }
  });
  scheduleFlush();
}

export function resetDb() {
  if (!db) return;
  clearStmtCache();
  // Parameter-free exec is compatible across both drivers — no adapter needed.
  db.exec("DELETE FROM kv");
  db.exec("DELETE FROM meta");
}
