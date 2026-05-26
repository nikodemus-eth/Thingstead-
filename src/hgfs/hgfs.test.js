import { describe, expect, it } from "vitest";
import {
  createDefaultHgfsState,
  moveHgfsCard,
  prepareHgfsConnectorExport,
  recordHgfsInferenceReceipt,
  recordHgfsReviewDecision,
  shapeHgfsIntent,
} from "./hgfs.js";

const NOW = "2026-06-01T00:00:00.000Z";

function shapedHgfs() {
  return shapeHgfsIntent(
    createDefaultHgfsState({ projectName: "Automate UI testing", now: NOW }),
    {
      idea_description: "Automate UI testing",
      appetite_weeks: 4,
      constraints: ["No external SaaS", "Browser compatibility"],
      originator: "user:researcher",
      problem: "Manual regression testing is too slow.",
      success_criteria: ["80% reduction in manual testing time"],
      shaping_doc_url: "basecamp/doc/123",
    },
    { actorId: "human:shaper", now: NOW }
  ).hgfs;
}

describe("createDefaultHgfsState", () => {
  it("creates a six-week local HGFS state with WIP-limited columns", () => {
    const hgfs = createDefaultHgfsState({
      projectName: "Automate UI testing",
      now: NOW,
    });

    expect(hgfs.intent.intent_id).toMatch(/^INT-2026-/);
    expect(hgfs.intent.idea_description).toBe("Automate UI testing");
    expect(hgfs.cycle.cycle_start).toBe("2026-06-01");
    expect(hgfs.cycle.cycle_end).toBe("2026-07-13");
    expect(hgfs.flow.columns).toEqual({
      ready: [],
      in_progress: [],
      review: [],
      validation: [],
      done: [],
    });
  });
});

describe("shapeHgfsIntent", () => {
  it("records appetite, immutable source hash, and Basecamp shaping document", () => {
    const result = shapeHgfsIntent(
      createDefaultHgfsState({ projectName: "Automate UI testing", now: NOW }),
      {
        idea_description: "Automate UI testing",
        appetite_weeks: 4,
        constraints: ["No external SaaS"],
        originator: "user:researcher",
        problem: "Manual regression testing is too slow.",
        success_criteria: ["80% reduction in manual testing time"],
        shaping_doc_url: "basecamp/doc/123",
      },
      { actorId: "human:shaper", now: NOW }
    );

    expect(result.hgfs.intent).toMatchObject({
      status: "shaped",
      appetite_weeks: 4,
      idea_description: "Automate UI testing",
      shaping_doc_url: "basecamp/doc/123",
      shaped_by: "human:shaper",
    });
    expect(result.hgfs.intent.source_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(result.event.type).toBe("HGFS_INTENT_SHAPED");
  });

  it("preserves shaped source text and records a revision when later text differs", () => {
    const first = shapedHgfs();
    const second = shapeHgfsIntent(
      first,
      {
        idea_description: "Automate browser UI testing",
        appetite_weeks: 4,
        constraints: ["No external SaaS"],
        originator: "user:researcher",
        problem: "Manual regression testing is too slow.",
        success_criteria: ["80% reduction in manual testing time"],
        shaping_doc_url: "basecamp/doc/123",
      },
      { actorId: "human:shaper", now: "2026-06-02T00:00:00.000Z" }
    ).hgfs;

    expect(second.intent.idea_description).toBe("Automate UI testing");
    expect(second.intent.revisions).toHaveLength(1);
    expect(second.intent.revisions[0]).toMatchObject({
      proposed_idea_description: "Automate browser UI testing",
      actor_id: "human:shaper",
    });
  });
});

describe("moveHgfsCard", () => {
  it("moves a card when target WIP capacity is available", () => {
    const hgfs = shapedHgfs();
    const withCards = {
      ...hgfs,
      flow: {
        ...hgfs.flow,
        cards: [{ id: "card-1", title: "Build Playwright harness", column: "ready" }],
        columns: { ...hgfs.flow.columns, ready: ["card-1"] },
      },
    };

    const result = moveHgfsCard(withCards, "card-1", "in_progress", {
      actorId: "human:builder",
      now: NOW,
    });

    expect(result.ok).toBe(true);
    expect(result.hgfs.flow.columns.ready).toEqual([]);
    expect(result.hgfs.flow.columns.in_progress).toEqual(["card-1"]);
    expect(result.event.type).toBe("HGFS_WIP_MOVED");
  });

  it("blocks a card move without mutating flow when target WIP limit is reached", () => {
    const hgfs = shapedHgfs();
    const fullFlow = {
      ...hgfs.flow,
      wip_limits: { ...hgfs.flow.wip_limits, in_progress: 1 },
      cards: [
        { id: "card-1", title: "Build Playwright harness", column: "ready" },
        { id: "card-2", title: "Generate test scenarios", column: "in_progress" },
      ],
      columns: {
        ...hgfs.flow.columns,
        ready: ["card-1"],
        in_progress: ["card-2"],
      },
    };
    const beforeFlow = structuredClone(fullFlow);

    const result = moveHgfsCard({ ...hgfs, flow: fullFlow }, "card-1", "in_progress", {
      actorId: "human:builder",
      now: NOW,
    });

    expect(result.ok).toBe(false);
    expect(result.reason).toBe("WIP_LIMIT_REACHED");
    expect(result.hgfs.flow).toEqual(beforeFlow);
    expect(result.event.type).toBe("HGFS_WIP_BLOCKED");
  });
});

describe("recordHgfsReviewDecision", () => {
  it("promotes a derivative artifact only after explicit human approval", () => {
    const sourceHash = shapedHgfs().intent.source_hash;
    const hgfs = {
      ...shapedHgfs(),
      derivative_artifacts: [
        {
          artifact_id: "artifact/test-suite",
          source_hash: sourceHash,
          status: "review_ready",
          latest_receipt_id: "HGFS-INF-123",
          adapter_id: "ACDS",
        },
      ],
    };

    const result = recordHgfsReviewDecision(
      hgfs,
      {
        artifact_id: "artifact/test-suite",
        decision: "approved",
        reviewer_id: "human:reviewer",
        comments: "Approved after comparing source and generated suite.",
      },
      { now: NOW }
    );

    expect(result.hgfs.derivative_artifacts[0].status).toBe("accepted");
    expect(result.hgfs.review_decisions[0]).toMatchObject({
      artifact_id: "artifact/test-suite",
      decision: "approved",
      reviewer_id: "human:reviewer",
      source_hash: sourceHash,
      derivative_refs: {
        artifact_id: "artifact/test-suite",
        latest_receipt_id: "HGFS-INF-123",
        adapter_id: "ACDS",
      },
    });
    expect(result.event.type).toBe("HGFS_REVIEW_DECIDED");
  });

  it("rejects approval attempts without a human reviewer", () => {
    expect(() =>
      recordHgfsReviewDecision(
        shapedHgfs(),
        { artifact_id: "artifact/test-suite", decision: "approved", comments: "Missing reviewer." },
        { now: NOW }
      )
    ).toThrow(/reviewer_id/);
  });

  it("rejects review decisions for artifacts without derivative evidence", () => {
    expect(() =>
      recordHgfsReviewDecision(
        shapedHgfs(),
        {
          artifact_id: "artifact/missing",
          decision: "approved",
          reviewer_id: "human:reviewer",
        },
        { now: NOW }
      )
    ).toThrow(/Unknown HGFS derivative artifact/);
  });
});

describe("recordHgfsInferenceReceipt", () => {
  it("requires a shaped source before recording approved adapter receipts", () => {
    expect(() =>
      recordHgfsInferenceReceipt(
        createDefaultHgfsState({ projectName: "Automate UI testing", now: NOW }),
        {
          adapter_id: "ACDS",
          artifact_id: "artifact/test-suite",
          input_hash: "b".repeat(64),
          output_hash: "c".repeat(64),
        },
        { actorId: "adapter:acds", now: NOW }
      )
    ).toThrow(/shaped intent source hash/);
  });
});

describe("prepareHgfsConnectorExport", () => {
  it("creates prepared Jira, Basecamp, and Rovo bundles without delivery claims", () => {
    const result = prepareHgfsConnectorExport(
      { id: "project-1", name: "Automate UI testing", hgfs: shapedHgfs() },
      { actorId: "human:facilitator", now: NOW }
    );

    expect(result.bundle.status).toBe("prepared");
    expect(result.bundle.deliveries).toEqual([]);
    expect(result.bundle.jira.issue_type).toBe("Governance Epic");
    expect(result.bundle.basecamp.document_url).toBe("basecamp/doc/123");
    expect(result.bundle.rovo.automations[0]).toMatch(/reminder/i);
    expect(result.event.type).toBe("HGFS_CONNECTOR_EXPORT_PREPARED");
  });
});
