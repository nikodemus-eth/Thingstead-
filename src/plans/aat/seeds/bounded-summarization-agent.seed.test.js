import { describe, it, expect } from "vitest";
import { createBoundedSummarizationAgentSeed } from "./bounded-summarization-agent.seed.js";
import { runAatPhaseChecks } from "../../../kernel/aatGateChecks.js";

describe("Bounded Summarization Agent seed", () => {
  const seed = createBoundedSummarizationAgentSeed({ ownerId: "owner:test" });

  it("returns plan.id = aat", () => {
    expect(seed.plan.id).toBe("aat");
    expect(seed.plan.version).toBe("0.1.0");
  });

  it("contains all seven phases", () => {
    expect(seed.phases).toHaveLength(7);
    expect(seed.phases.map((p) => p.code)).toEqual(["T1", "T2", "T3", "T4", "T5", "T6", "T7"]);
  });

  it("contains 11 artifacts with correct template IDs", () => {
    const templateIds = seed.phases.flatMap((p) => p.artifacts.map((a) => a.template_id));
    expect(templateIds).toHaveLength(11);
    expect(templateIds).toContain("aat.agent-charter.v1");
    expect(templateIds).toContain("aat.policy-card.v1");
    expect(templateIds).toContain("aat.context-surface.v1");
    expect(templateIds).toContain("aat.interface-contract.v1");
    expect(templateIds).toContain("aat.capability-map.v1");
    expect(templateIds).toContain("aat.inference-routing.v1");
    expect(templateIds).toContain("aat.validation-plan.v1");
    expect(templateIds).toContain("aat.adversarial-test-pack.v1");
    expect(templateIds).toContain("aat.orchestration-graph.v1");
    expect(templateIds).toContain("aat.deployment-profile.v1");
    expect(templateIds).toContain("aat.runtime-integrity-profile.v1");
  });

  it("all seeded artifacts have non-empty field_values", () => {
    for (const phase of seed.phases) {
      for (const artifact of phase.artifacts) {
        expect(Object.keys(artifact.field_values).length).toBeGreaterThan(0);
      }
    }
  });

  it("includes the aat policy extension", () => {
    expect(seed.policy.aat).toBeDefined();
    expect(seed.policy.aat.require_policy_card).toBe(true);
    expect(seed.policy.aat.require_adversarial_tests).toBe(true);
    expect(seed.policy.aat.require_runtime_integrity).toBe(true);
    expect(seed.policy.aat.prod_requires_human_attestation).toBe(true);
  });

  it("T1 gate checks pass on seeded data", () => {
    const errors = runAatPhaseChecks(seed.phases[0], seed);
    expect(errors).toEqual([]);
  });

  it("T2 gate checks pass on seeded data", () => {
    const errors = runAatPhaseChecks(seed.phases[1], seed);
    expect(errors).toEqual([]);
  });

  it("T3 gate checks pass on seeded data", () => {
    const errors = runAatPhaseChecks(seed.phases[2], seed);
    expect(errors).toEqual([]);
  });

  it("T4 gate checks pass on seeded data", () => {
    const errors = runAatPhaseChecks(seed.phases[3], seed);
    expect(errors).toEqual([]);
  });

  it("T5 gate checks pass on seeded data", () => {
    const errors = runAatPhaseChecks(seed.phases[4], seed);
    expect(errors).toEqual([]);
  });

  it("T6 gate checks pass on seeded data", () => {
    const errors = runAatPhaseChecks(seed.phases[5], seed);
    expect(errors).toEqual([]);
  });

  it("T7 gate checks pass on seeded data", () => {
    const errors = runAatPhaseChecks(seed.phases[6], seed);
    expect(errors).toEqual([]);
  });

  it("has empty ledger and audit_log", () => {
    expect(seed.ledger).toEqual([]);
    expect(seed.audit_log).toEqual([]);
  });
});
