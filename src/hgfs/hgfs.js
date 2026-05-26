import { stableStringify, sha256HexFromString } from "../kernel/hash.js";

export const HGFS_CONTRACT_ID = "DASL-THINGSTEAD-INTENT-001";
export const HGFS_CONTRACT_NAME = "IntentArtifact";

export const HGFS_COLUMNS = Object.freeze([
  "ready",
  "in_progress",
  "review",
  "validation",
  "done",
]);

const DEFAULT_WIP_LIMITS = Object.freeze({
  ready: null,
  in_progress: 3,
  review: 2,
  validation: 2,
  done: null,
});

function toDateOnly(isoString) {
  return new Date(isoString).toISOString().slice(0, 10);
}

function addDays(dateOnly, days) {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function normalizeStringList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function requireNonEmpty(value, label) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} is required.`);
  }
  return value.trim();
}

function validateAppetiteWeeks(value) {
  const appetite = Number(value);
  if (!Number.isInteger(appetite) || appetite < 1 || appetite > 6) {
    throw new Error("appetite_weeks must be an integer from 1 to 6.");
  }
  return appetite;
}

export function hashIntentSource(intent) {
  return sha256HexFromString(
    stableStringify({
      idea_description: intent.idea_description || "",
      originator: intent.originator || "",
      created_at: intent.created_at || "",
    })
  );
}

function buildIntentId(projectName, now) {
  const year = new Date(now).getUTCFullYear();
  const hash = sha256HexFromString(`${projectName || "intent"}|${toDateOnly(now)}`);
  return `INT-${year}-${hash.slice(0, 8).toUpperCase()}`;
}

export function createDefaultHgfsState({ projectName = "", now = new Date().toISOString() } = {}) {
  const cycleStart = toDateOnly(now);
  const intent = {
    intent_id: buildIntentId(projectName, now),
    status: "draft",
    idea_description: projectName || "",
    appetite_weeks: null,
    constraints: [],
    originator: "",
    problem: "",
    rabbit_holes: [],
    success_criteria: [],
    shaping_doc_url: "",
    governance_epic: "",
    created_at: now,
    shaped_at: null,
    shaped_by: null,
    source_hash: null,
    immutable_after_shaping: true,
    revisions: [],
  };

  return {
    contract_id: HGFS_CONTRACT_ID,
    contract_name: HGFS_CONTRACT_NAME,
    intent,
    cycle: {
      cadence: "six-week-cycle",
      appetite_max_weeks: 6,
      cycle_start: cycleStart,
      cycle_end: addDays(cycleStart, 42),
      cool_down_start: addDays(cycleStart, 42),
      cool_down_end: addDays(cycleStart, 56),
    },
    flow: {
      wip_limits: { ...DEFAULT_WIP_LIMITS },
      columns: {
        ready: [],
        in_progress: [],
        review: [],
        validation: [],
        done: [],
      },
      cards: [],
    },
    connectors: {
      jira: { governance_epic: "", dependencies: [], approval_requirements: [] },
      basecamp: { shaping_doc_url: "", project_url: "", message_board_url: "" },
      rovo: { automations: [] },
    },
    inference_receipts: [],
    derivative_artifacts: [],
    review_decisions: [],
    connector_exports: [],
  };
}

export function normalizeHgfsState(hgfs, { projectName = "", now = new Date().toISOString() } = {}) {
  const base = createDefaultHgfsState({ projectName, now });
  if (!hgfs || typeof hgfs !== "object") return base;
  return {
    ...base,
    ...hgfs,
    intent: { ...base.intent, ...(hgfs.intent || {}) },
    cycle: { ...base.cycle, ...(hgfs.cycle || {}) },
    flow: {
      ...base.flow,
      ...(hgfs.flow || {}),
      wip_limits: { ...base.flow.wip_limits, ...(hgfs.flow?.wip_limits || {}) },
      columns: { ...base.flow.columns, ...(hgfs.flow?.columns || {}) },
      cards: Array.isArray(hgfs.flow?.cards) ? hgfs.flow.cards : base.flow.cards,
    },
    connectors: {
      jira: { ...base.connectors.jira, ...(hgfs.connectors?.jira || {}) },
      basecamp: { ...base.connectors.basecamp, ...(hgfs.connectors?.basecamp || {}) },
      rovo: { ...base.connectors.rovo, ...(hgfs.connectors?.rovo || {}) },
    },
    inference_receipts: Array.isArray(hgfs.inference_receipts) ? hgfs.inference_receipts : [],
    derivative_artifacts: Array.isArray(hgfs.derivative_artifacts) ? hgfs.derivative_artifacts : [],
    review_decisions: Array.isArray(hgfs.review_decisions) ? hgfs.review_decisions : [],
    connector_exports: Array.isArray(hgfs.connector_exports) ? hgfs.connector_exports : [],
  };
}

export function shapeHgfsIntent(hgfs, details, { actorId = "unknown", now = new Date().toISOString() } = {}) {
  const current = normalizeHgfsState(hgfs, { now });
  const idea = requireNonEmpty(details?.idea_description, "idea_description");
  const problem = requireNonEmpty(details?.problem, "problem");
  const shapingDocUrl = requireNonEmpty(details?.shaping_doc_url, "shaping_doc_url");
  const appetiteWeeks = validateAppetiteWeeks(details?.appetite_weeks);
  const constraints = normalizeStringList(details?.constraints);
  const successCriteria = normalizeStringList(details?.success_criteria);
  if (constraints.length === 0) throw new Error("constraints are required.");
  if (successCriteria.length === 0) throw new Error("success_criteria are required.");

  const existingIntent = current.intent || {};
  const alreadyShaped = Boolean(existingIntent.source_hash);
  const revisions =
    alreadyShaped && idea !== existingIntent.idea_description
      ? (existingIntent.revisions || []).concat({
          proposed_idea_description: idea,
          actor_id: actorId,
          proposed_at: now,
          reason: "Source text is immutable after shaping.",
        })
      : existingIntent.revisions || [];

  const nextIntent = {
    ...existingIntent,
    status: "shaped",
    idea_description: alreadyShaped ? existingIntent.idea_description : idea,
    appetite_weeks: appetiteWeeks,
    constraints,
    originator: details?.originator || existingIntent.originator || actorId,
    problem,
    rabbit_holes: normalizeStringList(details?.rabbit_holes),
    success_criteria: successCriteria,
    shaping_doc_url: shapingDocUrl,
    governance_epic: details?.governance_epic || existingIntent.governance_epic || "",
    shaped_at: existingIntent.shaped_at || now,
    shaped_by: existingIntent.shaped_by || actorId,
    source_hash:
      existingIntent.source_hash ||
      hashIntentSource({
        idea_description: idea,
        originator: details?.originator || actorId,
        created_at: existingIntent.created_at || now,
      }),
    immutable_after_shaping: true,
    revisions,
  };

  const nextHgfs = {
    ...current,
    intent: nextIntent,
    connectors: {
      ...current.connectors,
      basecamp: {
        ...current.connectors.basecamp,
        shaping_doc_url: shapingDocUrl,
      },
      jira: {
        ...current.connectors.jira,
        governance_epic: nextIntent.governance_epic,
      },
    },
  };

  return {
    hgfs: nextHgfs,
    event: {
      type: "HGFS_INTENT_SHAPED",
      payload: {
        intent_id: nextIntent.intent_id,
        source_hash: nextIntent.source_hash,
        appetite_weeks: nextIntent.appetite_weeks,
        shaping_doc_url: nextIntent.shaping_doc_url,
      },
      actor_id: actorId,
      at: now,
    },
  };
}

export function addHgfsFlowCard(hgfs, card, { actorId = "unknown", now = new Date().toISOString() } = {}) {
  const current = normalizeHgfsState(hgfs, { now });
  const id = requireNonEmpty(card?.id, "card.id");
  const title = requireNonEmpty(card?.title, "card.title");
  const column = HGFS_COLUMNS.includes(card?.column) ? card.column : "ready";
  const existing = current.flow.cards.some((item) => item.id === id);
  if (existing) throw new Error(`HGFS card already exists: ${id}`);

  const nextCard = {
    id,
    title,
    column,
    derivative_artifact_id: card?.derivative_artifact_id || "",
    created_at: now,
    created_by: actorId,
  };
  const columns = { ...current.flow.columns, [column]: current.flow.columns[column].concat(id) };
  const nextHgfs = {
    ...current,
    flow: {
      ...current.flow,
      cards: current.flow.cards.concat(nextCard),
      columns,
    },
  };
  return {
    hgfs: nextHgfs,
    event: {
      type: "HGFS_FLOW_CARD_ADDED",
      payload: { card_id: id, title, column },
      actor_id: actorId,
      at: now,
    },
  };
}

export function setHgfsWipLimit(
  hgfs,
  column,
  limit,
  { actorId = "unknown", now = new Date().toISOString() } = {}
) {
  const current = normalizeHgfsState(hgfs, { now });
  if (!HGFS_COLUMNS.includes(column)) throw new Error(`Unknown HGFS column: ${column}`);
  const normalizedLimit = limit === "" || limit == null ? null : Number(limit);
  if (normalizedLimit != null && (!Number.isInteger(normalizedLimit) || normalizedLimit < 0)) {
    throw new Error("WIP limit must be a non-negative integer or blank.");
  }
  return {
    hgfs: {
      ...current,
      flow: {
        ...current.flow,
        wip_limits: {
          ...current.flow.wip_limits,
          [column]: normalizedLimit,
        },
      },
    },
    event: {
      type: "HGFS_WIP_LIMIT_SET",
      payload: { column, limit: normalizedLimit },
      actor_id: actorId,
      at: now,
    },
  };
}

export function moveHgfsCard(hgfs, cardId, toColumn, { actorId = "unknown", now = new Date().toISOString() } = {}) {
  const current = normalizeHgfsState(hgfs, { now });
  if (!HGFS_COLUMNS.includes(toColumn)) throw new Error(`Unknown HGFS column: ${toColumn}`);
  const card = current.flow.cards.find((item) => item.id === cardId);
  if (!card) throw new Error(`Unknown HGFS card: ${cardId}`);
  const limit = current.flow.wip_limits[toColumn];
  const targetCount = current.flow.columns[toColumn]?.length || 0;
  if (Number.isInteger(limit) && targetCount >= limit) {
    return {
      ok: false,
      reason: "WIP_LIMIT_REACHED",
      hgfs: current,
      event: {
        type: "HGFS_WIP_BLOCKED",
        payload: { card_id: cardId, from_column: card.column, to_column: toColumn, limit },
        actor_id: actorId,
        at: now,
      },
    };
  }

  const columns = {};
  for (const column of HGFS_COLUMNS) {
    const withoutCard = (current.flow.columns[column] || []).filter((id) => id !== cardId);
    columns[column] = column === toColumn ? withoutCard.concat(cardId) : withoutCard;
  }
  const cards = current.flow.cards.map((item) =>
    item.id === cardId ? { ...item, column: toColumn, moved_at: now, moved_by: actorId } : item
  );

  return {
    ok: true,
    hgfs: { ...current, flow: { ...current.flow, cards, columns } },
    event: {
      type: "HGFS_WIP_MOVED",
      payload: { card_id: cardId, from_column: card.column, to_column: toColumn },
      actor_id: actorId,
      at: now,
    },
  };
}

export function recordHgfsInferenceReceipt(
  hgfs,
  receipt,
  { actorId = "unknown", now = new Date().toISOString() } = {}
) {
  const current = normalizeHgfsState(hgfs, { now });
  if (!current.intent.source_hash) {
    throw new Error("HGFS inference receipts require a shaped intent source hash.");
  }
  const artifactId = requireNonEmpty(receipt?.artifact_id, "artifact_id");
  const adapterId = requireNonEmpty(receipt?.adapter_id, "adapter_id");
  const nextReceipt = {
    receipt_id:
      receipt?.receipt_id ||
      `HGFS-INF-${sha256HexFromString(`${adapterId}|${artifactId}|${now}`).slice(0, 12)}`,
    adapter_id: adapterId,
    artifact_id: artifactId,
    input_hash: requireNonEmpty(receipt?.input_hash, "input_hash"),
    output_hash: requireNonEmpty(receipt?.output_hash, "output_hash"),
    recorded_at: now,
    recorded_by: actorId,
  };
  const existingArtifact = current.derivative_artifacts.find((artifact) => artifact.artifact_id === artifactId);
  const derivative = {
    ...(existingArtifact || {}),
    artifact_id: artifactId,
    source_hash: current.intent.source_hash,
    adapter_id: adapterId,
    status: "review_ready",
    latest_receipt_id: nextReceipt.receipt_id,
  };
  const derivatives = existingArtifact
    ? current.derivative_artifacts.map((artifact) => (artifact.artifact_id === artifactId ? derivative : artifact))
    : current.derivative_artifacts.concat(derivative);

  return {
    hgfs: {
      ...current,
      inference_receipts: current.inference_receipts.concat(nextReceipt),
      derivative_artifacts: derivatives,
    },
    event: {
      type: "HGFS_INFERENCE_RECEIPT_RECORDED",
      payload: { receipt_id: nextReceipt.receipt_id, adapter_id: adapterId, artifact_id: artifactId },
      actor_id: actorId,
      at: now,
    },
  };
}

export function recordHgfsReviewDecision(hgfs, decision, { now = new Date().toISOString() } = {}) {
  const current = normalizeHgfsState(hgfs, { now });
  const artifactId = requireNonEmpty(decision?.artifact_id, "artifact_id");
  const reviewerId = requireNonEmpty(decision?.reviewer_id, "reviewer_id");
  const reviewDecision = requireNonEmpty(decision?.decision, "decision");
  if (!["approved", "rejected", "edited", "rerun"].includes(reviewDecision)) {
    throw new Error("decision must be approved, rejected, edited, or rerun.");
  }
  const artifact = current.derivative_artifacts.find((item) => item.artifact_id === artifactId);
  if (!artifact) {
    throw new Error(`Unknown HGFS derivative artifact: ${artifactId}`);
  }
  if (!artifact.source_hash) {
    throw new Error("HGFS review decisions require derivative source_hash evidence.");
  }

  const nextDecision = {
    decision_id: `HGFS-REV-${sha256HexFromString(`${artifactId}|${reviewerId}|${now}`).slice(0, 12)}`,
    artifact_id: artifactId,
    decision: reviewDecision,
    reviewer_id: reviewerId,
    comments: decision?.comments || "",
    source_hash: artifact.source_hash,
    derivative_refs: {
      artifact_id: artifact.artifact_id,
      latest_receipt_id: artifact.latest_receipt_id || null,
      adapter_id: artifact.adapter_id || null,
    },
    decided_at: now,
  };
  const targetStatus = reviewDecision === "approved" ? "accepted" : "active";
  const derivatives = current.derivative_artifacts.map((artifact) =>
    artifact.artifact_id === artifactId
      ? { ...artifact, status: targetStatus, latest_review_decision_id: nextDecision.decision_id }
      : artifact
  );

  return {
    hgfs: {
      ...current,
      derivative_artifacts: derivatives,
      review_decisions: current.review_decisions.concat(nextDecision),
    },
    event: {
      type: "HGFS_REVIEW_DECIDED",
      payload: {
        decision_id: nextDecision.decision_id,
        artifact_id: artifactId,
        decision: reviewDecision,
        reviewer_id: reviewerId,
      },
      actor_id: reviewerId,
      at: now,
    },
  };
}

export function prepareHgfsConnectorExport(
  project,
  { actorId = "unknown", now = new Date().toISOString() } = {}
) {
  const hgfs = normalizeHgfsState(project?.hgfs, { projectName: project?.name || "", now });
  const exportId = `HGFS-EXPORT-${sha256HexFromString(`${project?.id || ""}|${now}`).slice(0, 12)}`;
  const bundle = {
    export_id: exportId,
    status: "prepared",
    prepared_at: now,
    prepared_by: actorId,
    deliveries: [],
    contract_id: hgfs.contract_id,
    intent_id: hgfs.intent.intent_id,
    jira: {
      issue_type: "Governance Epic",
      summary: hgfs.intent.idea_description || project?.name || "HGFS Intent",
      governance_epic: hgfs.intent.governance_epic || hgfs.connectors.jira.governance_epic || "",
      dependencies: hgfs.connectors.jira.dependencies || [],
      approval_requirements: hgfs.connectors.jira.approval_requirements || [],
    },
    basecamp: {
      document_url: hgfs.intent.shaping_doc_url || hgfs.connectors.basecamp.shaping_doc_url || "",
      project_url: hgfs.connectors.basecamp.project_url || "",
      message_board_url: hgfs.connectors.basecamp.message_board_url || "",
    },
    rovo: {
      automations:
        hgfs.connectors.rovo.automations?.length > 0
          ? hgfs.connectors.rovo.automations
          : ["Send reminder when Review ready artifacts have no recorded reviewer decision."],
    },
  };

  return {
    hgfs: { ...hgfs, connector_exports: hgfs.connector_exports.concat(bundle) },
    bundle,
    event: {
      type: "HGFS_CONNECTOR_EXPORT_PREPARED",
      payload: { export_id: exportId, intent_id: hgfs.intent.intent_id },
      actor_id: actorId,
      at: now,
    },
  };
}
