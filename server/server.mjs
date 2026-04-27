import http from "node:http";
import { promises as fsp } from "node:fs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { shouldAcceptWrite, rebuildIndex } from "./conflict.mjs";
import { runQuietSeedDemo, QUIET_SEED_FILENAMES } from "./quiet-seed-demo.mjs";
import { isGateReady as evaluateGateReady } from "../src/kernel/gateEvaluator.js";
import { getTrackPolicy } from "../src/kernel/trackPolicies.js";
import { countNonWhitespaceChars } from "../src/kernel/textMetrics.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--host") out.host = argv[++i];
    else if (a === "--port") out.port = Number(argv[++i]);
    else if (a === "--strictPort") out.strictPort = true;
    else if (a === "--distDir") out.distDir = argv[++i];
    else if (a === "--dataDir") out.dataDir = argv[++i];
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const HOST = args.host || process.env.HOST || "127.0.0.1";
const PORT = Number(args.port || process.env.PORT || 4173);

const ROOT = path.resolve(__dirname, "..");

function resolveDir(maybePath, fallback) {
  if (!maybePath) return fallback;
  if (path.isAbsolute(maybePath)) return maybePath;
  return path.join(ROOT, maybePath);
}

const DIST_DIR = resolveDir(args.distDir || process.env.DIST_DIR, path.join(ROOT, "dist"));
const DATA_DIR = resolveDir(args.dataDir || process.env.DATA_DIR, path.join(ROOT, ".ai-agent-platform-data"));
const PROJECTS_DIR = path.join(DATA_DIR, "projects");
const QUIET_SEED_REPO_EVIDENCE_ROOT = resolveDir(
  process.env.THINGSTEAD_QUIET_SEED_REPO_EVIDENCE_ROOT,
  path.join(ROOT, "evidence/quiet-seed-demo")
);
const QUIET_SEED_THINGSPACE_ROOT = resolveDir(
  process.env.THINGSTEAD_QUIET_SEED_THINGSPACE_ROOT,
  "/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Exports/thingstead-quiet-seed-demo"
);
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const WRITE_INTENT_HEADER = "x-thingstead-write-intent";
const WRITE_INTENT_VALUE = "thingstead-ui";
const DEFAULT_RULE_ENGINE_VERSION = "1";
const SERVER_PLAN_TEMPLATES = Object.freeze({
  cpmai: Object.freeze({
    templatePath: path.join(ROOT, "src/data/cpmai-template.json"),
    version: "1.0.0",
    track: "CPMAI",
    attachLegacyBindings: true,
  }),
  "aipo-governance": Object.freeze({
    templatePath: path.join(ROOT, "src/data/aipo-template.json"),
    version: "1.0.0",
    track: null,
    attachLegacyBindings: false,
  }),
  "pmi-waterfall": Object.freeze({
    templatePath: path.join(ROOT, "src/data/pmi-waterfall-template.json"),
    version: "1.0.0",
    track: "PMI_WATERFALL",
    attachLegacyBindings: false,
  }),
  "pmi-agile": Object.freeze({
    templatePath: path.join(ROOT, "src/data/pmi-agile-template.json"),
    version: "1.0.0",
    track: "PMI_AGILE",
    attachLegacyBindings: false,
  }),
  aat: Object.freeze({
    templatePath: path.join(ROOT, "src/data/aat-template.json"),
    version: "0.1.0",
    track: "AGENT_AUTOMATION",
    attachLegacyBindings: false,
  }),
  act: Object.freeze({
    templatePath: path.join(ROOT, "src/data/act-template.json"),
    version: "0.1.0",
    track: "AGENT_CONTROL",
    attachLegacyBindings: false,
  }),
});

let templateRegistryCache = null;
const planTemplateCache = new Map();

const MIME = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".ico", "image/x-icon"],
  [".map", "application/json; charset=utf-8"],
  [".woff2", "font/woff2"],
]);

async function ensureDirs() {
  await fsp.mkdir(PROJECTS_DIR, { recursive: true });
}

function send(res, status, headers, body) {
  res.writeHead(status, headers);
  res.end(body);
}

function sendJson(res, status, obj) {
  send(res, status, { "Content-Type": "application/json; charset=utf-8" }, JSON.stringify(obj));
}

function getAllowedOrigins(req) {
  const allowed = new Set();
  const host = typeof req.headers.host === "string" && req.headers.host.trim().length > 0
    ? req.headers.host.trim()
    : `127.0.0.1:${PORT}`;
  const proto = typeof req.headers["x-forwarded-proto"] === "string" && req.headers["x-forwarded-proto"].trim().length > 0
    ? req.headers["x-forwarded-proto"].split(",")[0].trim().toLowerCase()
    : "http";
  allowed.add(`${proto}://${host}`);

  const extra = process.env.THINGSTEAD_ALLOWED_ORIGINS;
  if (typeof extra === "string" && extra.trim().length > 0) {
    for (const raw of extra.split(",")) {
      const value = raw.trim();
      if (!value) continue;
      try {
        const parsed = new URL(value);
        allowed.add(`${parsed.protocol}//${parsed.host}`);
      } catch {
        // Ignore malformed origins.
      }
    }
  }

  return allowed;
}

function validateWriteRequest(req, url) {
  if (!url.pathname.startsWith("/api/")) return null;
  if (!WRITE_METHODS.has(req.method || "")) return null;

  const intent = req.headers[WRITE_INTENT_HEADER];
  if (intent !== WRITE_INTENT_VALUE) {
    return {
      status: 403,
      body: { error: "WRITE_INTENT_REQUIRED" },
    };
  }

  const originHeader = req.headers.origin;
  if (typeof originHeader !== "string" || originHeader.trim().length === 0) {
    return null;
  }

  let canonicalOrigin = "";
  try {
    const parsed = new URL(originHeader);
    canonicalOrigin = `${parsed.protocol}//${parsed.host}`;
  } catch {
    return {
      status: 403,
      body: { error: "BAD_ORIGIN" },
    };
  }

  const allowedOrigins = getAllowedOrigins(req);
  if (!allowedOrigins.has(canonicalOrigin)) {
    return {
      status: 403,
      body: { error: "ORIGIN_NOT_ALLOWED" },
    };
  }

  return null;
}

async function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw new Error("BODY_TOO_LARGE");
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return JSON.parse(text);
}

async function atomicWriteJson(filePath, obj) {
  const dir = path.dirname(filePath);
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.tmp`);
  const data = JSON.stringify(obj, null, 2);
  // Open a file handle to allow fsync before rename for write durability.
  const fh = await fsp.open(tmpPath, "w");
  try {
    await fh.writeFile(data, "utf8");
    await fh.sync();
  } finally {
    await fh.close();
  }
  await fsp.rename(tmpPath, filePath);
}

function safeProjectId(id) {
  // Keep filesystem-safe and predictable.
  if (typeof id !== "string") return null;
  if (!/^[a-zA-Z0-9._-]{1,128}$/.test(id)) return null;
  return id;
}

function projectPath(id) {
  return path.join(PROJECTS_DIR, `${id}.json`);
}

function loadJsonFileCached(filePath, cache) {
  if (cache.has(filePath)) return cache.get(filePath);
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    throw new Error(`Failed to load ${filePath}: ${err.message}`);
  }
  cache.set(filePath, parsed);
  return parsed;
}

function loadTemplateRegistry() {
  if (!templateRegistryCache) {
    try {
      templateRegistryCache = JSON.parse(
        fs.readFileSync(path.join(ROOT, "src/data/template-registry.json"), "utf8")
      );
    } catch (err) {
      throw new Error(`Failed to load template registry: ${err.message}`);
    }
  }
  return templateRegistryCache;
}

function getTemplateVersionFromRegistry(templateId, templateVersion) {
  if (!templateId || !templateVersion) return null;
  const registry = loadTemplateRegistry();
  return registry?.templates?.[templateId]?.versions?.[String(templateVersion)] || null;
}

function getLatestTemplateVersionFromRegistry(templateId) {
  const registry = loadTemplateRegistry();
  const template = registry?.templates?.[templateId];
  const versions = template?.versions ? Object.keys(template.versions) : [];
  if (versions.length === 0) return null;
  const sorted = versions.slice().sort((a, b) => {
    const na = Number(a);
    const nb = Number(b);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return a.localeCompare(b);
  });
  return template.versions[sorted[sorted.length - 1]] || null;
}

function findLegacyTemplateByPhaseAndName(phaseNumber, artifactName) {
  if (!artifactName) return null;
  const registry = loadTemplateRegistry();
  const templates = registry?.templates || {};
  const phaseNum = Number(phaseNumber);
  for (const templateId of Object.keys(templates)) {
    const latest = getLatestTemplateVersionFromRegistry(templateId);
    if (!latest) continue;
    if (Number(latest.phase_number) === phaseNum && latest.name === artifactName) {
      return latest;
    }
  }
  return null;
}

function resolveServerTemplate(phase, artifact) {
  if (!artifact) return { template: null, binding: "missing" };
  const templateId = artifact.template_id;
  const templateVersion = artifact.template_version;
  const storedHash = artifact.template_hash;

  if (typeof templateId === "string" && templateId.trim().length > 0 && templateVersion) {
    const template = getTemplateVersionFromRegistry(templateId, templateVersion);
    if (!template) return { template: null, binding: "unresolved" };
    if (typeof storedHash === "string" && storedHash.length > 0) {
      if (storedHash !== template.template_hash) return { template: null, binding: "mismatch" };
      return { template, binding: "verified" };
    }
    return { template, binding: "unverified" };
  }

  const legacy = findLegacyTemplateByPhaseAndName(phase?.phase_number ?? phase?.id, artifact.name);
  return legacy ? { template: legacy, binding: "legacy" } : { template: null, binding: "missing" };
}

function buildProjectFromServerTemplate({
  name,
  planId,
  deviceId = "server",
  governanceMode = "team",
  linkedAgentIds = [],
}) {
  const spec = SERVER_PLAN_TEMPLATES[planId];
  if (!spec) return null;

  const template = loadJsonFileCached(spec.templatePath, planTemplateCache);
  const now = new Date().toISOString();
  const normalizedMode = governanceMode === "solo" ? "solo" : "team";
  const ownerId = `owner:${deviceId}`;

  return {
    schemaVersion: 1,
    schema_version: "1",
    plan: { id: planId, version: spec.version },
    plan_id: planId,
    plan_version: spec.version,
    track: spec.track,
    id: randomUUID(),
    name,
    description: "",
    governance_mode: normalizedMode,
    project_owner: ownerId,
    template_set_profile: normalizedMode === "solo" ? "minimum-compliance" : "standard",
    created: now,
    lastModified: now,
    lastSavedFrom: deviceId,
    meta: {
      schema_version: "1",
      rule_engine_version: DEFAULT_RULE_ENGINE_VERSION,
      normalized_at: now,
    },
    phases: (template.phases || []).map((phase) => ({
      id: phase.id,
      phase_number: phase.id, // Assumes numeric phase IDs from template data
      name: phase.name,
      code: phase.code,
      color: phase.color,
      iterative: phase.iterative || false,
      goNoGoDecision: {
        status: "pending",
        decidedAt: null,
        notes: "",
        attestation_type: normalizedMode === "solo" ? "solo_attestation" : "team_decision",
      },
      artifacts: (phase.artifacts || []).map((artifact) => {
        const templateId = artifact.templateSlug || null;
        const latestTemplate = spec.attachLegacyBindings
          ? findLegacyTemplateByPhaseAndName(phase.id, artifact.name)
          : getLatestTemplateVersionFromRegistry(templateId);
        return {
          id: randomUUID(),
          name: artifact.name,
          category: artifact.category,
          isGateBlocking: artifact.isGateBlocking,
          assigned_to: ownerId,
          phase_id: phase.id,
          template_id: latestTemplate?.template_id || templateId,
          template_version: latestTemplate?.template_version || latestTemplate?.version || null,
          template_hash: latestTemplate?.template_hash || null,
          field_values: {},
          status: "not-started",
          rationale: "",
          notes: "",
          comments: [],
          lastModified: now,
          waiver: null,
          ...(artifact.rationale_policy ? { rationale_policy: artifact.rationale_policy } : {}),
        };
      }),
    })),
    aiAgentPlatform: {
      linkedAgentIds,
      lastAgentHeartbeat: null,
      advisoryDrafts: {},
    },
  };
}

async function listProjectsIndex() {
  await ensureDirs();
  return rebuildIndex(PROJECTS_DIR);
}

function buildAIAgentPlatformMeta(project) {
  const oc = project?.aiAgentPlatform && typeof project.aiAgentPlatform === "object" && !Array.isArray(project.aiAgentPlatform)
    ? project.aiAgentPlatform
    : {};
  return {
    linkedAgentIds: Array.isArray(oc.linkedAgentIds) ? oc.linkedAgentIds : [],
    lastAgentHeartbeat: typeof oc.lastAgentHeartbeat === "string" ? oc.lastAgentHeartbeat : null,
    advisoryDrafts: oc.advisoryDrafts && typeof oc.advisoryDrafts === "object" && !Array.isArray(oc.advisoryDrafts)
      ? oc.advisoryDrafts
      : {},
  };
}

async function handleAIAgentPlatformApi(req, res, url) {
  const now = new Date().toISOString();

  // GET /api/ai-agent-platform/health
  if (req.method === "GET" && url.pathname === "/api/ai-agent-platform/health") {
    return send(
      res,
      200,
      { "Content-Type": "application/json; charset=utf-8", "X-Thingstead-Deterministic": "true" },
      JSON.stringify({ ok: true, integration: "ai-agent-platform-thingstead-v1.0" })
    );
  }

  // GET /api/ai-agent-platform/projects
  if (req.method === "GET" && url.pathname === "/api/ai-agent-platform/projects") {
    await ensureDirs();
    const files = await fsp.readdir(PROJECTS_DIR).catch(() => []);
    const projects = {};
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const id = file.slice(0, -5);
      try {
        const raw = await fsp.readFile(projectPath(id), "utf8");
        const project = JSON.parse(raw);
        const name = typeof project?.name === "string" ? project.name : id;
        const lastModified = typeof project?.lastModified === "string" ? project.lastModified : null;
        projects[id] = { id, name, lastModified, aiAgentPlatform: buildAIAgentPlatformMeta(project) };
      } catch {
        // ignore corrupt files
      }
    }
    return sendJson(res, 200, { projects });
  }

  // POST /api/ai-agent-platform/projects
  if (req.method === "POST" && url.pathname === "/api/ai-agent-platform/projects") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: "BAD_JSON" });
    }
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const planId = typeof body?.planId === "string" ? body.planId.trim() : "";
    if (!name || !planId) {
      return sendJson(res, 400, { error: "INVALID_BODY", detail: "name and planId are required" });
    }
    const linkedAgentIds = Array.isArray(body.linkedAgentIds) ? body.linkedAgentIds : [];
    const project = buildProjectFromServerTemplate({ name, planId, linkedAgentIds });
    if (!project) {
      return sendJson(res, 400, { error: "INVALID_BODY", detail: "Unsupported planId" });
    }
    await ensureDirs();
    await atomicWriteJson(projectPath(project.id), project);
    return sendJson(res, 201, { ok: true, project });
  }

  // GET /api/ai-agent-platform/projects/:id
  const projectGetMatch = url.pathname.match(/^\/api\/ai-agent-platform\/projects\/([^/]+)$/);
  if (req.method === "GET" && projectGetMatch) {
    const id = safeProjectId(projectGetMatch[1]);
    if (!id) return sendJson(res, 400, { error: "INVALID_ID" });
    try {
      const raw = await fsp.readFile(projectPath(id), "utf8");
      const project = JSON.parse(raw);
      return sendJson(res, 200, { project: { ...project, aiAgentPlatform: buildAIAgentPlatformMeta(project) } });
    } catch {
      return sendJson(res, 404, { error: "NOT_FOUND" });
    }
  }

  // POST /api/ai-agent-platform/proposals
  if (req.method === "POST" && url.pathname === "/api/ai-agent-platform/proposals") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: "BAD_JSON" });
    }
    const projectId = safeProjectId(body?.projectId);
    const draftId = typeof body?.draftId === "string" && body.draftId.trim().length > 0 ? body.draftId.trim() : null;
    if (!projectId || !draftId) {
      return sendJson(res, 400, { error: "INVALID_BODY", detail: "projectId and draftId are required" });
    }
    if (countNonWhitespaceChars(body?.content) === 0) {
      return sendJson(res, 400, { error: "INVALID_BODY", detail: "content is required" });
    }
    let project;
    try {
      const raw = await fsp.readFile(projectPath(projectId), "utf8");
      project = JSON.parse(raw);
    } catch {
      return sendJson(res, 404, { error: "NOT_FOUND" });
    }
    const oc = buildAIAgentPlatformMeta(project);
    oc.advisoryDrafts[draftId] = {
      content: String(body.content).trim(),
      createdAt: now,
    };
    // CRITICAL: only write aiAgentPlatform namespace — never touch project.phases or artifacts
    const updated = { ...project, aiAgentPlatform: oc };
    await atomicWriteJson(projectPath(projectId), updated);
    return sendJson(res, 200, { ok: true, draftId });
  }

  // POST /api/ai-agent-platform/heartbeat
  if (req.method === "POST" && url.pathname === "/api/ai-agent-platform/heartbeat") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: "BAD_JSON" });
    }
    const projectId = safeProjectId(body?.projectId);
    const agentId = typeof body?.agentId === "string" && body.agentId.trim().length > 0 ? body.agentId.trim() : null;
    if (!projectId || !agentId) {
      return sendJson(res, 400, { error: "INVALID_BODY", detail: "projectId and agentId are required" });
    }
    let project;
    try {
      const raw = await fsp.readFile(projectPath(projectId), "utf8");
      project = JSON.parse(raw);
    } catch {
      return sendJson(res, 404, { error: "NOT_FOUND" });
    }
    const oc = buildAIAgentPlatformMeta(project);
    if (!oc.linkedAgentIds.includes(agentId)) {
      oc.linkedAgentIds = [...oc.linkedAgentIds, agentId];
    }
    oc.lastAgentHeartbeat = now;
    const updated = { ...project, aiAgentPlatform: oc };
    await atomicWriteJson(projectPath(projectId), updated);
    return sendJson(res, 200, { ok: true, agentId, linkedAgentIds: oc.linkedAgentIds, lastAgentHeartbeat: oc.lastAgentHeartbeat });
  }

  // GET /api/ai-agent-platform/gate/:projectId/:phaseNumber
  const gateMatch = url.pathname.match(/^\/api\/ai-agent-platform\/gate\/([^/]+)\/(\d+)$/);
  if (req.method === "GET" && gateMatch) {
    const projectId = safeProjectId(gateMatch[1]);
    const phaseNumber = parseInt(gateMatch[2], 10);
    if (!projectId || !(phaseNumber >= 1)) return sendJson(res, 400, { error: "INVALID_PARAMS" });
    let project;
    try {
      const raw = await fsp.readFile(projectPath(projectId), "utf8");
      project = JSON.parse(raw);
    } catch {
      return sendJson(res, 404, { error: "NOT_FOUND" });
    }
    const phase = (project.phases || []).find(
      (item) => Number(item?.phase_number ?? item?.id) === phaseNumber
    );
    if (!phase) {
      return sendJson(res, 200, {
        ready: false,
        projectId,
        phaseNumber,
        advisory: true,
        reason: "PHASE_NOT_FOUND",
      });
    }

    const policy = project?.policy ?? null;
    const trackPolicy = project?.track ? getTrackPolicy(project.track) : null;
    const ready = evaluateGateReady(
      phase,
      resolveServerTemplate,
      policy,
      trackPolicy,
      project
    );
    return sendJson(res, 200, { ready, projectId, phaseNumber, advisory: true });
  }

  return sendJson(res, 404, { error: "NOT_FOUND" });
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/health") {
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "GET" && url.pathname === "/api/projects") {
    const index = await listProjectsIndex();
    return sendJson(res, 200, index);
  }

  const projectMatch = url.pathname.match(/^\/api\/projects\/([^/]+)$/);
  if (projectMatch) {
    const id = safeProjectId(projectMatch[1]);
    if (!id) return sendJson(res, 400, { error: "INVALID_ID" });

    if (req.method === "GET") {
      try {
        const raw = await fsp.readFile(projectPath(id), "utf8");
        const project = JSON.parse(raw);
        return sendJson(res, 200, { project });
      } catch {
        return sendJson(res, 404, { error: "NOT_FOUND" });
      }
    }

    if (req.method === "PUT") {
      try {
        const body = await readJsonBody(req);
        const project = body?.project ?? body;
        if (!project || typeof project !== "object") {
          return sendJson(res, 400, { error: "INVALID_PROJECT" });
        }
        // Ensure stored object id matches URL id if provided.
        if (typeof project.id === "string" && project.id !== id) {
          return sendJson(res, 400, { error: "ID_MISMATCH" });
        }
        // Conflict detection: reject stale writes based on lastModified timestamp.
        let existingProject = null;
        try {
          const existingRaw = await fsp.readFile(projectPath(id), "utf8");
          existingProject = JSON.parse(existingRaw);
        } catch {
          // File doesn't exist yet — first write, always accepted.
        }
        if (existingProject) {
          const accepted = shouldAcceptWrite(
            existingProject.lastModified ?? null,
            project.lastModified ?? null
          );
          if (!accepted) {
            return sendJson(res, 409, { error: "CONFLICT", serverProject: existingProject });
          }
        }
        const toStore = { ...project, id };
        await ensureDirs();
        await atomicWriteJson(projectPath(id), toStore);
        const index = await listProjectsIndex();
        return sendJson(res, 200, { ok: true, index, project: toStore });
      } catch (e) {
        if (String(e?.message) === "BODY_TOO_LARGE") {
          return sendJson(res, 413, { error: "BODY_TOO_LARGE" });
        }
        return sendJson(res, 400, { error: "BAD_JSON" });
      }
    }

    if (req.method === "DELETE") {
      try {
        await fsp.unlink(projectPath(id));
      } catch {
        // ignore
      }
      const index = await listProjectsIndex();
      return sendJson(res, 200, { ok: true, index });
    }
  }

  // GET /api/index/rebuild — scans PROJECTS_DIR and returns a fresh index
  if (req.method === "GET" && url.pathname === "/api/index/rebuild") {
    await ensureDirs();
    const rebuilt = await rebuildIndex(PROJECTS_DIR);
    return sendJson(res, 200, rebuilt);
  }

  if (req.method === "GET" && url.pathname === "/api/sovereignty/quiet-seed-demo") {
    try {
      const raw = await fsp.readFile(
        path.join(QUIET_SEED_REPO_EVIDENCE_ROOT, QUIET_SEED_FILENAMES.brief),
        "utf8"
      );
      return sendJson(res, 200, {
        ok: true,
        brief: JSON.parse(raw),
        repoEvidenceRoot: QUIET_SEED_REPO_EVIDENCE_ROOT,
        thingspaceRoot: QUIET_SEED_THINGSPACE_ROOT,
      });
    } catch (error) {
      if (error?.code === "ENOENT") {
        return sendJson(res, 200, {
          ok: true,
          brief: null,
          repoEvidenceRoot: QUIET_SEED_REPO_EVIDENCE_ROOT,
          thingspaceRoot: QUIET_SEED_THINGSPACE_ROOT,
        });
      }
      return sendJson(res, 500, {
        ok: false,
        error: "BRIEF_READ_FAILED",
        repoEvidenceRoot: QUIET_SEED_REPO_EVIDENCE_ROOT,
        thingspaceRoot: QUIET_SEED_THINGSPACE_ROOT,
      });
    }
  }

  if (req.method === "POST" && url.pathname === "/api/sovereignty/quiet-seed-demo") {
    const result = await runQuietSeedDemo({
      repoEvidenceRoot: QUIET_SEED_REPO_EVIDENCE_ROOT,
      thingspaceRoot: QUIET_SEED_THINGSPACE_ROOT,
      skipThingspace: process.env.THINGSTEAD_QUIET_SEED_SKIP_THINGSPACE === "1",
    });
    return sendJson(res, 200, result);
  }

  if (url.pathname.startsWith("/api/ai-agent-platform/")) {
    return await handleAIAgentPlatformApi(req, res, url);
  }

  return sendJson(res, 404, { error: "NOT_FOUND" });
}

async function serveStatic(req, res, url) {
  if (!fs.existsSync(DIST_DIR)) {
    return send(
      res,
      500,
      { "Content-Type": "text/plain; charset=utf-8" },
      "dist/ missing. Run: npm run build\n"
    );
  }

  const pathname = decodeURIComponent(url.pathname);
  const candidate =
    pathname === "/" ? "/index.html" : pathname;
  const filePath = path.join(DIST_DIR, candidate);

  // Prevent path traversal.
  if (!filePath.startsWith(DIST_DIR)) {
    return send(res, 400, { "Content-Type": "text/plain; charset=utf-8" }, "Bad path\n");
  }

  try {
    const stat = await fsp.stat(filePath);
    if (stat.isDirectory()) {
      return send(res, 404, { "Content-Type": "text/plain; charset=utf-8" }, "Not found\n");
    }
    const ext = path.extname(filePath);
    const ct = MIME.get(ext) || "application/octet-stream";
    const data = await fsp.readFile(filePath);
    return send(res, 200, { "Content-Type": ct, "Cache-Control": "no-cache" }, data);
  } catch {
    // SPA fallback.
    try {
      const indexPath = path.join(DIST_DIR, "index.html");
      const data = await fsp.readFile(indexPath);
      return send(res, 200, { "Content-Type": MIME.get(".html"), "Cache-Control": "no-cache" }, data);
    } catch {
      return send(res, 404, { "Content-Type": "text/plain; charset=utf-8" }, "Not found\n");
    }
  }
}

async function main() {
  await ensureDirs();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    try {
      const writeValidation = validateWriteRequest(req, url);
      if (writeValidation) {
        return sendJson(res, writeValidation.status, writeValidation.body);
      }
      if (url.pathname.startsWith("/api/")) {
        return await handleApi(req, res, url);
      }
      return await serveStatic(req, res, url);
    } catch {
      return sendJson(res, 500, { error: "INTERNAL_ERROR" });
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`Thingstead server listening on http://${HOST}:${PORT}`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
