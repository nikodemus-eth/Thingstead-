import { migrateProject } from "../migrations/index.js";
import { kvGet, kvSet, kvDelete, kvSetMany, getDb } from "./sqliteDb.js";

const PROJECT_INDEX_KEY = "cpmai-project-index";
const SETTINGS_KEY = "cpmai-settings";

function safeSetItem(key, value) {
  try {
    const raw = JSON.stringify(value);
    kvSet(key, raw);
    return true;
  } catch {
    return false;
  }
}

function safeGetItem(key) {
  try {
    const raw = kvGet(key);
    if (raw === null) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveProjectIndex(index) {
  return safeSetItem(PROJECT_INDEX_KEY, index) ? index : null;
}

export function loadProjectIndex() {
  return safeGetItem(PROJECT_INDEX_KEY);
}

export function saveProject(projectId, projectData) {
  const key = `cpmai-project-${projectId}`;
  return safeSetItem(key, projectData) ? projectData : null;
}

export function loadProject(projectId) {
  const key = `cpmai-project-${projectId}`;
  const data = safeGetItem(key);
  if (!data || !data.current) return data;
  const migrated = migrateProject(data.current);
  if (migrated) {
    return { ...data, current: migrated };
  }
  return data;
}

export function saveSettings(settings) {
  return safeSetItem(SETTINGS_KEY, settings) ? settings : null;
}

export function loadSettings() {
  return safeGetItem(SETTINGS_KEY);
}

export function deleteProject(projectId) {
  try {
    kvDelete(`cpmai-project-${projectId}`);
    return true;
  } catch {
    return false;
  }
}

// Atomic multi-key helpers (project + index) for crash-safe updates.
export function saveProjectAndIndex(projectId, projectData, index) {
  const projectKey = `cpmai-project-${projectId}`;
  try {
    kvSetMany([
      { key: projectKey, value: JSON.stringify(projectData) },
      { key: PROJECT_INDEX_KEY, value: JSON.stringify(index) },
    ]);
    return { projectData, index };
  } catch {
    return null;
  }
}

export function deleteProjectAndIndex(projectId, index) {
  const projectKey = `cpmai-project-${projectId}`;
  try {
    kvSetMany([
      { key: PROJECT_INDEX_KEY, value: JSON.stringify(index) },
    ]);
    kvDelete(projectKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns storage usage info for proactive quota monitoring.
 * Queries SQLite instead of iterating localStorage.
 */
export function getStorageUsage() {
  try {
    const row = getDb()
      .prepare(
        "SELECT COALESCE(SUM((LENGTH(key) + LENGTH(value)) * 2), 0) AS total_bytes FROM kv WHERE key LIKE 'cpmai-%'"
      )
      .get();
    const totalBytes = row?.total_bytes ?? 0;
    const estimatedLimitBytes = 50 * 1024 * 1024; // 50MB conservative IndexedDB estimate
    const usagePercent = Math.round((totalBytes / estimatedLimitBytes) * 100);
    return {
      usedBytes: totalBytes,
      usedMB: (totalBytes / (1024 * 1024)).toFixed(2),
      estimatedLimitMB: 50,
      usagePercent,
      isWarning: usagePercent >= 80,
      isCritical: usagePercent >= 95,
    };
  } catch {
    return {
      usedBytes: 0,
      usedMB: "0.00",
      estimatedLimitMB: 50,
      usagePercent: 0,
      isWarning: false,
      isCritical: false,
    };
  }
}
