import { describe, it, expect } from "vitest";
import { buildNewActProject, ACT_PLAN_ID } from "./index.js";
import { loadPlanDefinition, getRegisteredPlanIds } from "../loader.js";
import { createLocalFirstRoutingAgentSeed } from "./seeds/local-first-routing-agent.seed.js";
import { runActPhaseChecks } from "../../kernel/actGateChecks.js";

describe("ACT plan", () => {
  it("is registered in loader", () => {
    expect(getRegisteredPlanIds()).toContain("act");
    const def = loadPlanDefinition("act");
    expect(def.id).toBe("act");
    expect(def.phases).toHaveLength(7);
  });

  it("builds a project with correct structure", () => {
    const project = buildNewActProject("Test Agent", "device1");
    expect(project.plan.id).toBe("act");
    expect(project.track).toBe("AGENT_CONTROL");
    expect(project.phases).toHaveLength(7);
    // 10 total artifacts across 7 phases
    const totalArtifacts = project.phases.reduce((sum, p) => sum + p.artifacts.length, 0);
    expect(totalArtifacts).toBe(10);
  });

  it("all artifacts are core and gate-blocking", () => {
    const project = buildNewActProject("Test", "d1");
    for (const phase of project.phases) {
      for (const artifact of phase.artifacts) {
        expect(artifact.category).toBe("core");
        expect(artifact.isGateBlocking).toBe(true);
      }
    }
  });

  it("assigns rationale_policy to all artifacts", () => {
    const project = buildNewActProject("Test", "d1");
    for (const phase of project.phases) {
      for (const artifact of phase.artifacts) {
        expect(artifact.rationale_policy).toBeDefined();
        expect(artifact.rationale_policy.required).toBe(true);
      }
    }
  });

  it("phases are 0-indexed (T0–T6)", () => {
    const project = buildNewActProject("Test", "d1");
    const ids = project.phases.map((p) => p.id);
    expect(ids).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("each phase has a code field", () => {
    const project = buildNewActProject("Test", "d1");
    for (const phase of project.phases) {
      expect(phase.code).toMatch(/^T\d$/);
    }
  });

  it("seed project passes all gate checks", () => {
    const project = createLocalFirstRoutingAgentSeed();
    for (const phase of project.phases) {
      const errors = runActPhaseChecks(phase, project);
      expect(errors, `Phase T${phase.id} failed: ${errors.join("; ")}`).toEqual([]);
    }
  });
});
