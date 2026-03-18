/**
 * SQLite-backed key-value store.
 *
 * Browser: @sqlite.org/sqlite-wasm (in-memory WASM, persisted to IndexedDB)
 * Node/test: better-sqlite3 (in-memory native)
 *
 * All kv* functions are synchronous. Only initDb() is async.
 */

const IS_NODE =
  typeof process !== "undefined" &&
  process.versions != null &&
  process.versions.node != null;

let db = null;
let stmtCache = {};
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

function clearStmtCache() {
  stmtCache = {};
}

function getStmt(sql) {
  if (!stmtCache[sql]) {
    stmtCache[sql] = db.prepare(sql);
  }
  return stmtCache[sql];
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
    const bytes = db.export();
    await saveBytesToIdb(bytes);
  } catch {
    // Non-fatal.
  }
}

// ---------------------------------------------------------------------------
// localStorage migration
// ---------------------------------------------------------------------------

function migrateFromLocalStorage(database) {
  if (typeof localStorage === "undefined") return;
  if (typeof localStorage.key !== "function") return;

  // Check if already migrated.
  try {
    const stmt = database.prepare("SELECT value FROM meta WHERE key = 'migrated_from_localstorage'");
    const row = stmt.get();
    if (row) return;
  } catch {
    // Table might not exist yet — proceed.
  }

  const keysToMigrate = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith("cpmai-")) {
      keysToMigrate.push(key);
    }
  }

  if (keysToMigrate.length === 0) return;

  const insert = database.prepare("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)");
  const insertMeta = database.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)");

  const runInTransaction = database.transaction(() => {
    for (const key of keysToMigrate) {
      const value = localStorage.getItem(key);
      if (value !== null) {
        insert.run(key, value);
      }
    }
    insertMeta.run("migrated_from_localstorage", new Date().toISOString());
  });
  runInTransaction();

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
    migrateFromLocalStorage(db);
    return;
  }

  // Browser — use @sqlite.org/sqlite-wasm
  const { default: sqlite3InitModule } = await import("@sqlite.org/sqlite-wasm");
  const sqlite3 = await sqlite3InitModule();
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
      migrateFromLocalStorage(db);
      return;
    }
  }

  db = new oo.DB();
  runSchema(db);
  migrateFromLocalStorage(db);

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
  const row = getStmt("SELECT value FROM kv WHERE key = ?").get(key);
  return row ? row.value : null;
}

export function kvSet(key, value) {
  getStmt("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)").run(key, value);
  scheduleFlush();
}

export function kvDelete(key) {
  getStmt("DELETE FROM kv WHERE key = ?").run(key);
  scheduleFlush();
}

export function kvClear() {
  db.exec("DELETE FROM kv");
  db.exec("DELETE FROM meta");
}

export function kvSetMany(entries) {
  const insert = getStmt("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)");
  const runInTransaction = db.transaction(() => {
    for (const entry of entries) {
      insert.run(entry.key, entry.value);
    }
  });
  runInTransaction();
  scheduleFlush();
}

export function resetDb() {
  if (!db) return;
  clearStmtCache();
  db.exec("DELETE FROM kv");
  db.exec("DELETE FROM meta");
}
