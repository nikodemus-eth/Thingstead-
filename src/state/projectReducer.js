import { normalizeProject } from "../utils/normalizeProject.js";
import { randomUUID } from "../utils/uuid.js";
import { verifyProjectIntegrity } from "../utils/projectIntegrity.js";
import { appendEntry, LedgerEventType } from "../kernel/ledger.js";
import {
  addHgfsFlowCard,
  moveHgfsCard,
  prepareHgfsConnectorExport,
  recordHgfsInferenceReceipt,
  recordHgfsReviewDecision,
  setHgfsWipLimit,
  shapeHgfsIntent,
} from "../hgfs/hgfs.js";

export const initialState = {
  projects: {},
  currentProjectId: null,
  currentProject: null,
  history: [],
  historyIndex: -1,
  isDirty: false,
  settings: {},
};

export function cloneProject(project) {
  return JSON.parse(JSON.stringify(project));
}

export function updateArtifactInProject(project, phaseId, artifactId, changes) {
  const phases = project?.phases || [];
  const phaseIndex = phases.findIndex((p) => p.id === phaseId);
  if (phaseIndex === -1) return project;

  const phase = phases[phaseIndex];
  const artifacts = phase.artifacts || [];
  const artifactIndex = artifacts.findIndex((a) => a.id === artifactId);
  if (artifactIndex === -1) return project;

  const previousArtifact = artifacts[artifactIndex];
  const mergedArtifact = { ...previousArtifact, ...changes };
  const updatedArtifact = mergedArtifact;
  const updatedArtifacts = artifacts.slice();
  updatedArtifacts[artifactIndex] = updatedArtifact;

  const updatedPhase = { ...phase, artifacts: updatedArtifacts };
  const updatedPhases = phases.slice();
  updatedPhases[phaseIndex] = updatedPhase;

  return { ...project, phases: updatedPhases };
}

export function updateArtifactWaiverInProject(project, phaseId, artifactId, waiver, actorId) {
  const phases = project?.phases || [];
  const phaseIndex = phases.findIndex((p) => p.id === phaseId);
  if (phaseIndex === -1) return project;

  const phase = phases[phaseIndex];
  const artifacts = phase.artifacts || [];
  const artifactIndex = artifacts.findIndex((a) => a.id === artifactId);
  if (artifactIndex === -1) return project;

  const previousArtifact = artifacts[artifactIndex];
  const nextArtifact = { ...previousArtifact, waiver: waiver || null, lastModified: new Date().toISOString() };

  const updatedArtifacts = artifacts.slice();
  updatedArtifacts[artifactIndex] = nextArtifact;
  const updatedPhase = { ...phase, artifacts: updatedArtifacts };
  const updatedPhases = phases.slice();
  updatedPhases[phaseIndex] = updatedPhase;

  const previousWaived = Boolean(previousArtifact?.waiver?.waived);
  const nextWaived = Boolean(waiver && waiver.waived);

  const auditEvent = {
    id: randomUUID(),
    at: new Date().toISOString(),
    actor_id: actorId || "unknown",
    type: nextWaived ? "WAIVER_APPLIED" : "WAIVER_REMOVED",
    phase_id: phaseId,
    artifact_id: artifactId,
    rationale: nextWaived ? waiver?.rationale || "" : "",
  };

  const audit_log = Array.isArray(project.audit_log) ? project.audit_log.slice() : [];
  let ledger = Array.isArray(project.ledger) ? project.ledger : [];

  // Only record when waiver state changes or rationale changes meaningfully.
  if (previousWaived !== nextWaived || (nextWaived && previousArtifact?.waiver?.rationale !== waiver?.rationale)) {
    audit_log.push(auditEvent);

    // Append to cryptographic ledger.
    try {
      const result = appendEntry(
        ledger,
        nextWaived ? LedgerEventType.WAIVER_APPLIED : LedgerEventType.WAIVER_REMOVED,
        { phase_id: phaseId, artifact_id: artifactId, rationale: nextWaived ? waiver?.rationale || "" : "" },
        actorId || "unknown"
      );
      ledger = result.ledger;
    } catch {
      // Non-fatal: ledger append failure should not block governance operations.
    }
  }

  return { ...project, phases: updatedPhases, audit_log, ledger };
}

export function updateGateDecisionInProject(project, phaseId, decision, actorId) {
  const phases = project?.phases || [];
  const phaseIndex = phases.findIndex((p) => p.id === phaseId);
  if (phaseIndex === -1) return project;

  const phase = phases[phaseIndex];
  const updatedPhase = { ...phase, goNoGoDecision: { ...decision } };
  const updatedPhases = phases.slice();
  updatedPhases[phaseIndex] = updatedPhase;

  let ledger = Array.isArray(project.ledger) ? project.ledger : [];

  // Log gate decisions to the cryptographic ledger.
  if (decision?.status === "go" || decision?.status === "no-go") {
    try {
      const result = appendEntry(
        ledger,
        LedgerEventType.GATE_DECIDED,
        {
          phase_id: phaseId,
          decision: decision.status,
          notes: decision.notes || "",
          attestation_type: decision.attestation_type || null,
        },
        actorId || "unknown"
      );
      ledger = result.ledger;
    } catch {
      // Non-fatal: ledger append failure should not block governance operations.
    }
  }

  return { ...project, phases: updatedPhases, ledger };
}

function appendGovernanceEvent(project, event) {
  if (!project || !event) return project;
  const audit_log = Array.isArray(project.audit_log) ? project.audit_log.slice() : [];
  const auditEvent = {
    id: randomUUID(),
    at: event.at || new Date().toISOString(),
    actor_id: event.actor_id || "unknown",
    type: event.type,
    ...(event.payload || {}),
  };
  audit_log.push(auditEvent);

  let ledger = Array.isArray(project.ledger) ? project.ledger : [];
  try {
    const result = appendEntry(
      ledger,
      LedgerEventType[event.type] || event.type,
      event.payload || {},
      event.actor_id || "unknown",
      event.at,
      project.track
    );
    ledger = result.ledger;
  } catch {
    // Non-fatal: ledger append failure should not block local governance editing.
  }

  return {
    ...project,
    audit_log,
    ledger,
    lastModified: event.at || new Date().toISOString(),
  };
}

export function clampHistory(history, historyIndex, maxSnapshots = 5) {
  if (history.length <= maxSnapshots) return { history, historyIndex };
  const overflow = history.length - maxSnapshots;
  return {
    history: history.slice(overflow),
    historyIndex: Math.max(historyIndex - overflow, 0),
  };
}

export function createSnapshot(state, project) {
  // Guard: don't snapshot corrupt state (duplicate IDs, etc.)
  const integrity = verifyProjectIntegrity(project);
  if (!integrity.ok) {
    console.warn("[Thingstead] Skipping snapshot: project failed integrity check", integrity.errors);
    return clampHistory(state.history, state.historyIndex);
  }
  const snapshot = cloneProject(project);
  const baseHistory = state.history.slice(0, state.historyIndex + 1);
  const nextHistory = baseHistory.concat(snapshot);
  const nextIndex = nextHistory.length - 1;
  return clampHistory(nextHistory, nextIndex);
}

export function reducer(state, action) {
  switch (action.type) {
    case "LOAD_PROJECT_INDEX": {
      const index = action.payload || {};
      return {
        ...state,
        projects: index.projects || {},
        currentProjectId: index.currentProjectId || null,
      };
    }
    case "SET_CURRENT_PROJECT": {
      const { projectId, projectData } = action.payload || {};
      const normalizedCurrent = normalizeProject(projectData?.current || null);
      const normalizedHistory = (projectData?.history || []).map((snapshot) =>
        normalizeProject(snapshot)
      );
      return {
        ...state,
        currentProjectId: projectId || null,
        currentProject: normalizedCurrent,
        history: normalizedHistory,
        historyIndex:
          typeof projectData?.historyIndex === "number"
            ? projectData.historyIndex
            : -1,
        isDirty: false,
      };
    }
    case "UPDATE_ARTIFACT": {
      const { phaseId, artifactId, changes } = action.payload || {};
      if (!state.currentProject) return state;
      const updatedProject = updateArtifactInProject(
        state.currentProject,
        phaseId,
        artifactId,
        changes || {}
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "SET_ARTIFACT_WAIVER": {
      const { phaseId, artifactId, waiver, actorId } = action.payload || {};
      if (!state.currentProject) return state;
      const updatedProject = updateArtifactWaiverInProject(
        state.currentProject,
        phaseId,
        artifactId,
        waiver,
        actorId
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "SET_GATE_DECISION": {
      const { phaseId, decision, actorId } = action.payload || {};
      if (!state.currentProject) return state;
      const updatedProject = updateGateDecisionInProject(
        state.currentProject,
        phaseId,
        decision || {},
        actorId
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "SHAPE_HGFS_INTENT": {
      const { details, actorId, now } = action.payload || {};
      if (!state.currentProject) return state;
      const result = shapeHgfsIntent(state.currentProject.hgfs, details || {}, {
        actorId,
        now,
      });
      const updatedProject = appendGovernanceEvent(
        { ...state.currentProject, hgfs: result.hgfs },
        result.event
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "ADD_HGFS_FLOW_CARD": {
      const { card, actorId, now } = action.payload || {};
      if (!state.currentProject) return state;
      const result = addHgfsFlowCard(state.currentProject.hgfs, card || {}, { actorId, now });
      const updatedProject = appendGovernanceEvent(
        { ...state.currentProject, hgfs: result.hgfs },
        result.event
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "SET_HGFS_WIP_LIMIT": {
      const { column, limit, actorId, now } = action.payload || {};
      if (!state.currentProject) return state;
      const result = setHgfsWipLimit(state.currentProject.hgfs, column, limit, {
        actorId,
        now,
      });
      const updatedProject = appendGovernanceEvent(
        { ...state.currentProject, hgfs: result.hgfs },
        result.event
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "MOVE_HGFS_CARD": {
      const { cardId, toColumn, actorId, now } = action.payload || {};
      if (!state.currentProject) return state;
      const result = moveHgfsCard(state.currentProject.hgfs, cardId, toColumn, {
        actorId,
        now,
      });
      const updatedProject = appendGovernanceEvent(
        { ...state.currentProject, hgfs: result.hgfs },
        result.event
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "RECORD_HGFS_INFERENCE_RECEIPT": {
      const { receipt, actorId, now } = action.payload || {};
      if (!state.currentProject) return state;
      const result = recordHgfsInferenceReceipt(state.currentProject.hgfs, receipt || {}, {
        actorId,
        now,
      });
      const updatedProject = appendGovernanceEvent(
        { ...state.currentProject, hgfs: result.hgfs },
        result.event
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "RECORD_HGFS_REVIEW_DECISION": {
      const { decision, now } = action.payload || {};
      if (!state.currentProject) return state;
      const result = recordHgfsReviewDecision(state.currentProject.hgfs, decision || {}, { now });
      const updatedProject = appendGovernanceEvent(
        { ...state.currentProject, hgfs: result.hgfs },
        result.event
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "PREPARE_HGFS_CONNECTOR_EXPORT": {
      const { actorId, now } = action.payload || {};
      if (!state.currentProject) return state;
      const result = prepareHgfsConnectorExport(state.currentProject, { actorId, now });
      const updatedProject = appendGovernanceEvent(
        { ...state.currentProject, hgfs: result.hgfs },
        result.event
      );
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "SAVE_SNAPSHOT": {
      if (!state.currentProject) return state;
      const tip = state.history[state.historyIndex];
      if (tip && JSON.stringify(tip) === JSON.stringify(state.currentProject)) {
        return state;
      }
      const clamped = createSnapshot(state, state.currentProject);
      return {
        ...state,
        history: clamped.history,
        historyIndex: clamped.historyIndex,
      };
    }
    case "UNDO": {
      if (state.historyIndex <= 0) return state;
      const nextIndex = state.historyIndex - 1;
      const restored = cloneProject(state.history[nextIndex]);
      // Preserve the current ledger — it is append-only and must not revert.
      restored.ledger = state.currentProject?.ledger || [];
      return {
        ...state,
        currentProject: restored,
        historyIndex: nextIndex,
        isDirty: false,
      };
    }
    case "REDO": {
      if (state.historyIndex >= state.history.length - 1) return state;
      const nextIndex = state.historyIndex + 1;
      const restored = cloneProject(state.history[nextIndex]);
      // Preserve the current ledger — it is append-only and must not revert.
      restored.ledger = state.currentProject?.ledger || [];
      return {
        ...state,
        currentProject: restored,
        historyIndex: nextIndex,
        isDirty: false,
      };
    }
    case "MARK_CLEAN":
      return { ...state, isDirty: false };
    case "MARK_DIRTY":
      return { ...state, isDirty: true };
    case "CREATE_PROJECT": {
      const { projectId, projectSummary, projectData, actorId } = action.payload || {};
      if (!projectId) return state;
      const normalizedCurrent = normalizeProject(projectData?.current || null);
      const normalizedHistory = (projectData?.history || []).map((snapshot) =>
        normalizeProject(snapshot)
      );

      // Append PROJECT_CREATED genesis entry to the ledger.
      let currentWithLedger = normalizedCurrent;
      if (currentWithLedger) {
        try {
          const result = appendEntry(
            currentWithLedger.ledger || [],
            LedgerEventType.PROJECT_CREATED,
            { project_id: projectId },
            actorId || "unknown"
          );
          currentWithLedger = { ...currentWithLedger, ledger: result.ledger };
        } catch {
          // Non-fatal: ledger append failure should not block project creation.
        }
      }

      return {
        ...state,
        projects: {
          ...state.projects,
          [projectId]: projectSummary || { id: projectId },
        },
        currentProjectId: projectId,
        currentProject: currentWithLedger,
        history: normalizedHistory,
        historyIndex:
          typeof projectData?.historyIndex === "number"
            ? projectData.historyIndex
            : -1,
        isDirty: false,
      };
    }
    case "DELETE_PROJECT": {
      const { projectId } = action.payload || {};
      if (!projectId) return state;
      const nextProjects = { ...state.projects };
      delete nextProjects[projectId];
      const isCurrent = state.currentProjectId === projectId;
      return {
        ...state,
        projects: nextProjects,
        currentProjectId: isCurrent ? null : state.currentProjectId,
        currentProject: isCurrent ? null : state.currentProject,
        history: isCurrent ? [] : state.history,
        historyIndex: isCurrent ? -1 : state.historyIndex,
        isDirty: isCurrent ? false : state.isDirty,
      };
    }
    case "IMPORT_PROJECT": {
      const { projectId, projectSummary } = action.payload || {};
      if (!projectId) return state;
      return {
        ...state,
        projects: {
          ...state.projects,
          [projectId]: projectSummary || { id: projectId },
        },
      };
    }
    case "UPDATE_PROJECT_META": {
      const { changes } = action.payload || {};
      if (!state.currentProject || !changes) return state;
      const updatedProject = { ...state.currentProject, ...changes };
      const snapshot = createSnapshot(state, updatedProject);
      return {
        ...state,
        currentProject: updatedProject,
        history: snapshot.history,
        historyIndex: snapshot.historyIndex,
        isDirty: true,
      };
    }
    case "UPDATE_SETTINGS": {
      const settings = action.payload || {};
      return { ...state, settings: { ...state.settings, ...settings } };
    }
    default:
      return state;
  }
}
