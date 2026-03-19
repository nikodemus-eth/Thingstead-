import { describe, it, expect } from "vitest";
import { buildNewAatProject, AAT_PLAN_ID, AAT_PLAN_VERSION } from "./index.js";

describe("AAT project builder", () => {
  it("builds a project with 7 phases and correct plan metadata", () => {
    const project = buildNewAatProject("Test Agent", "test-device", "solo");

    expect(project.plan.id).toBe(AAT_PLAN_ID);
    expect(project.plan.version).toBe(AAT_PLAN_VERSION);
    expect(project.plan_id).toBe("aat");
    expect(project.track).toBe("AGENT_AUTOMATION");
    expect(project.phases).toHaveLength(7);
  });

  it("assigns correct phase names and codes", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    const names = project.phases.map((p) => p.name);
    expect(names).toEqual([
      "Agent Charter",
      "Context Surface",
      "Interface Contracts",
      "Capability Mapping",
      "Agent Validation",
      "Orchestration",
      "Runtime Integrity",
    ]);
    const codes = project.phases.map((p) => p.code);
    expect(codes).toEqual(["T1", "T2", "T3", "T4", "T5", "T6", "T7"]);
  });

  it("creates the correct number of artifacts per phase", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    const counts = project.phases.map((p) => p.artifacts.length);
    // T1:2, T2:1, T3:1, T4:2, T5:2, T6:2, T7:1 = 11 total
    expect(counts).toEqual([2, 1, 1, 2, 2, 2, 1]);
  });

  it("binds template_id slugs to all artifacts", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    const slugs = project.phases.flatMap((p) =>
      p.artifacts.map((a) => a.template_id)
    );
    expect(slugs).toEqual([
      "aat.agent-charter.v1",
      "aat.policy-card.v1",
      "aat.context-surface.v1",
      "aat.interface-contract.v1",
      "aat.capability-map.v1",
      "aat.inference-routing.v1",
      "aat.validation-plan.v1",
      "aat.adversarial-test-pack.v1",
      "aat.orchestration-graph.v1",
      "aat.deployment-profile.v1",
      "aat.runtime-integrity-profile.v1",
    ]);
  });

  it("marks all artifacts as gate-blocking", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    const allBlocking = project.phases.flatMap((p) =>
      p.artifacts.map((a) => a.isGateBlocking)
    );
    expect(allBlocking.every(Boolean)).toBe(true);
  });

  it("includes empty ledger and audit_log", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    expect(project.ledger).toEqual([]);
    expect(project.audit_log).toEqual([]);
  });

  it("compiles a policy with AGENT_AUTOMATION track overrides", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    expect(project.policy).toBeDefined();
    expect(project.policy.gate.allow_no_go_continue).toBe(false);
    expect(project.policy.waiver.friction.core.rationale_min_length).toBe(80);
  });

  it("sets solo governance mode correctly", () => {
    const project = buildNewAatProject("Test Agent", "test-device", "solo");
    expect(project.governance_mode).toBe("solo");
    expect(project.template_set_profile).toBe("minimum-compliance");
  });
});
