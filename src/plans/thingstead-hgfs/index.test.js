import { describe, expect, it } from "vitest";
import {
  THINGSTEAD_HGFS_PLAN_ID,
  THINGSTEAD_HGFS_PLAN_VERSION,
  buildNewHgfsProject,
} from "./index.js";
import { GovernanceTrack } from "../../kernel/governanceTracks.js";

describe("Thingstead HGFS plan", () => {
  it("exports the canonical plan id and version", () => {
    expect(THINGSTEAD_HGFS_PLAN_ID).toBe("thingstead-hgfs");
    expect(THINGSTEAD_HGFS_PLAN_VERSION).toBe("0.1.0");
  });

  it("builds a one-intent HGFS project with six governed phases", () => {
    const project = buildNewHgfsProject("Automate UI testing", "device-1", "team", {
      now: "2026-06-01T00:00:00.000Z",
    });

    expect(project.plan).toEqual({
      id: THINGSTEAD_HGFS_PLAN_ID,
      version: THINGSTEAD_HGFS_PLAN_VERSION,
    });
    expect(project.track).toBe(GovernanceTrack.HYBRID_GOVERNANCE_FLOW);
    expect(project.phases.map((phase) => phase.name)).toEqual([
      "Intake & Shaping",
      "Betting & Governance Epic",
      "Execution Flow",
      "Inference & Artifact Generation",
      "Review & Approval",
      "Cycle Close & Cool-down",
    ]);
  });

  it("seeds the HGFS contract state with six-week cycle and WIP defaults", () => {
    const project = buildNewHgfsProject("Automate UI testing", "device-1", "team", {
      now: "2026-06-01T00:00:00.000Z",
    });

    expect(project.hgfs.contract_id).toBe("DASL-THINGSTEAD-INTENT-001");
    expect(project.hgfs.intent.status).toBe("draft");
    expect(project.hgfs.cycle.cycle_start).toBe("2026-06-01");
    expect(project.hgfs.cycle.cycle_end).toBe("2026-07-13");
    expect(project.hgfs.flow.wip_limits).toMatchObject({
      in_progress: 3,
      review: 2,
      validation: 2,
    });
  });
});
