import { describe, expect, it } from "vitest";
import { LedgerEventType } from "../kernel/ledger.js";
import { buildNewHgfsProject } from "../plans/thingstead-hgfs/index.js";
import { initialState, reducer } from "./projectReducer.js";

const NOW = "2026-06-01T00:00:00.000Z";

function stateWithHgfs(overrides = {}) {
  const project = buildNewHgfsProject("Automate UI testing", "device-1", "team", {
    now: NOW,
  });
  return {
    ...initialState,
    currentProjectId: project.id,
    currentProject: { ...project, ...overrides },
    history: [project],
    historyIndex: 0,
  };
}

function shapedState() {
  return reducer(stateWithHgfs(), {
    type: "SHAPE_HGFS_INTENT",
    payload: {
      actorId: "human:shaper",
      now: NOW,
      details: {
        idea_description: "Automate UI testing",
        appetite_weeks: 4,
        constraints: ["No external SaaS"],
        originator: "user:researcher",
        problem: "Manual regression testing is too slow.",
        success_criteria: ["80% reduction in manual testing time"],
        shaping_doc_url: "basecamp/doc/123",
      },
    },
  });
}

describe("HGFS reducer actions", () => {
  it("shapes an intent and records audit plus ledger evidence", () => {
    const next = shapedState();

    expect(next.currentProject.hgfs.intent.status).toBe("shaped");
    expect(next.currentProject.hgfs.intent.source_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(next.currentProject.audit_log.at(-1)).toMatchObject({
      type: LedgerEventType.HGFS_INTENT_SHAPED,
      actor_id: "human:shaper",
    });
    expect(next.currentProject.ledger.at(-1).type).toBe(LedgerEventType.HGFS_INTENT_SHAPED);
  });

  it("adds and moves HGFS flow cards with ledger evidence", () => {
    const withCard = reducer(shapedState(), {
      type: "ADD_HGFS_FLOW_CARD",
      payload: {
        actorId: "human:builder",
        now: NOW,
        card: {
          id: "card-1",
          title: "Build Playwright harness",
          derivative_artifact_id: "artifact/test-suite",
        },
      },
    });

    const moved = reducer(withCard, {
      type: "MOVE_HGFS_CARD",
      payload: {
        actorId: "human:builder",
        now: NOW,
        cardId: "card-1",
        toColumn: "in_progress",
      },
    });

    expect(moved.currentProject.hgfs.flow.columns.ready).toEqual([]);
    expect(moved.currentProject.hgfs.flow.columns.in_progress).toEqual(["card-1"]);
    expect(moved.currentProject.ledger.at(-1).type).toBe(LedgerEventType.HGFS_WIP_MOVED);
  });

  it("records blocked WIP moves without mutating HGFS flow", () => {
    const withFirst = reducer(shapedState(), {
      type: "ADD_HGFS_FLOW_CARD",
      payload: { actorId: "human:builder", now: NOW, card: { id: "card-1", title: "First" } },
    });
    const firstMoved = reducer(withFirst, {
      type: "MOVE_HGFS_CARD",
      payload: { actorId: "human:builder", now: NOW, cardId: "card-1", toColumn: "in_progress" },
    });
    const withSecond = reducer(firstMoved, {
      type: "ADD_HGFS_FLOW_CARD",
      payload: { actorId: "human:builder", now: NOW, card: { id: "card-2", title: "Second" } },
    });
    const limited = {
      ...withSecond,
      currentProject: {
        ...withSecond.currentProject,
        hgfs: {
          ...withSecond.currentProject.hgfs,
          flow: {
            ...withSecond.currentProject.hgfs.flow,
            wip_limits: { ...withSecond.currentProject.hgfs.flow.wip_limits, in_progress: 1 },
          },
        },
      },
    };
    const beforeFlow = structuredClone(limited.currentProject.hgfs.flow);

    const blocked = reducer(limited, {
      type: "MOVE_HGFS_CARD",
      payload: { actorId: "human:builder", now: NOW, cardId: "card-2", toColumn: "in_progress" },
    });

    expect(blocked.currentProject.hgfs.flow).toEqual(beforeFlow);
    expect(blocked.currentProject.audit_log.at(-1).type).toBe(LedgerEventType.HGFS_WIP_BLOCKED);
    expect(blocked.currentProject.ledger.at(-1).type).toBe(LedgerEventType.HGFS_WIP_BLOCKED);
  });

  it("records inference receipts, review approval, and prepared connector exports", () => {
    const withReceipt = reducer(shapedState(), {
      type: "RECORD_HGFS_INFERENCE_RECEIPT",
      payload: {
        actorId: "adapter:acds",
        now: NOW,
        receipt: {
          adapter_id: "ACDS",
          input_hash: "b".repeat(64),
          output_hash: "c".repeat(64),
          artifact_id: "artifact/test-suite",
        },
      },
    });
    const reviewed = reducer(withReceipt, {
      type: "RECORD_HGFS_REVIEW_DECISION",
      payload: {
        now: NOW,
        decision: {
          artifact_id: "artifact/test-suite",
          decision: "approved",
          reviewer_id: "human:reviewer",
          comments: "Approved after source comparison.",
        },
      },
    });
    const exported = reducer(reviewed, {
      type: "PREPARE_HGFS_CONNECTOR_EXPORT",
      payload: { actorId: "human:facilitator", now: NOW },
    });

    expect(reviewed.currentProject.hgfs.derivative_artifacts[0].status).toBe("accepted");
    expect(exported.currentProject.hgfs.connector_exports[0].status).toBe("prepared");
    expect(exported.currentProject.hgfs.connector_exports[0].deliveries).toEqual([]);
    expect(exported.currentProject.ledger.at(-1).type).toBe(
      LedgerEventType.HGFS_CONNECTOR_EXPORT_PREPARED
    );
  });
});
