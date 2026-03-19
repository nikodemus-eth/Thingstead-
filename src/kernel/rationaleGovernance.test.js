/**
 * Cross-track rationale governance tests.
 *
 * Verifies that rationale_policy is enforced generically across
 * AAT, PMI-Waterfall, PMI-Agile, and CPMAI via the same evaluator path.
 */

import { describe, it, expect } from "vitest";
import { isArtifactComplete, evaluateArtifactRationale } from "./artifactEvaluator.js";
import { evaluateRationale } from "./rationaleEvaluator.js";
import { buildNewWaterfallProject } from "../plans/pmi-waterfall/index.js";
import { buildNewAgileProject } from "../plans/pmi-agile/index.js";
import { buildNewAatProject } from "../plans/aat/index.js";
import { buildNewCpmaiProject } from "../plans/cpmai/index.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getGateBlockingArtifact(project) {
  for (const phase of project.phases) {
    for (const artifact of phase.artifacts) {
      if (artifact.isGateBlocking && artifact.rationale_policy?.required) {
        return artifact;
      }
    }
  }
  return null;
}

function getStrictArtifact(project) {
  for (const phase of project.phases) {
    for (const artifact of phase.artifacts) {
      if (artifact.rationale_policy?.quality_mode === "strict") {
        return artifact;
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// PMI-Waterfall
// ---------------------------------------------------------------------------

describe("PMI-Waterfall rationale governance", () => {
  it("gate-blocking artifact has rationale_policy", () => {
    const project = buildNewWaterfallProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    expect(artifact).not.toBeNull();
    expect(artifact.rationale_policy.required).toBe(true);
  });

  it("fails completion when rationale is required but missing", () => {
    const project = buildNewWaterfallProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    // artifact.rationale is "" — should fail
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(false);
  });

  it("passes completion when rationale meets requirements", () => {
    const project = buildNewWaterfallProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    artifact.rationale = "This gate decision is appropriate because all required deliverables have been reviewed and accepted.";
    artifact.notes = "Detailed notes supporting the gate record.";
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(true);
  });

  it("strict artifact rejects placeholder rationale", () => {
    const project = buildNewWaterfallProject("Test", "dev", "solo");
    const artifact = getStrictArtifact(project);
    expect(artifact).not.toBeNull();
    artifact.rationale = "tbd";
    const result = evaluateRationale(artifact.rationale, artifact.rationale_policy);
    expect(result.valid).toBe(false);
  });

  it("GateProof includes rationale fields", () => {
    const project = buildNewWaterfallProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    const result = evaluateArtifactRationale(artifact, null);
    expect(result).toHaveProperty("required");
    expect(result).toHaveProperty("present");
    expect(result).toHaveProperty("valid");
    expect(result).toHaveProperty("mode");
    expect(result).toHaveProperty("messages");
    expect(result.required).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// PMI-Agile
// ---------------------------------------------------------------------------

describe("PMI-Agile rationale governance", () => {
  it("gate-blocking artifact has rationale_policy", () => {
    const project = buildNewAgileProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    expect(artifact).not.toBeNull();
    expect(artifact.rationale_policy.required).toBe(true);
  });

  it("fails completion when rationale is required but missing", () => {
    const project = buildNewAgileProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(false);
  });

  it("passes completion when rationale meets requirements", () => {
    const project = buildNewAgileProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    artifact.rationale = "This sprint planning gate is appropriate because the sprint goal aligns with the product backlog priority.";
    artifact.notes = "Sprint objective documented and reviewed.";
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(true);
  });

  it("strict artifact rejects placeholder rationale", () => {
    const project = buildNewAgileProject("Test", "dev", "solo");
    const artifact = getStrictArtifact(project);
    expect(artifact).not.toBeNull();
    artifact.rationale = "n/a";
    const result = evaluateRationale(artifact.rationale, artifact.rationale_policy);
    expect(result.valid).toBe(false);
  });

  it("GateProof includes rationale fields", () => {
    const project = buildNewAgileProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    const result = evaluateArtifactRationale(artifact, null);
    expect(result.required).toBe(true);
    expect(result.valid).toBe(false); // empty rationale
    expect(result.messages.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// AAT (confirm still works)
// ---------------------------------------------------------------------------

describe("AAT rationale governance (cross-track consistency)", () => {
  it("gate-blocking artifact has rationale_policy", () => {
    const project = buildNewAatProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    expect(artifact).not.toBeNull();
    expect(artifact.rationale_policy.required).toBe(true);
  });

  it("fails completion when rationale is missing", () => {
    const project = buildNewAatProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// CPMAI (custom builder path)
// ---------------------------------------------------------------------------

describe("CPMAI rationale governance", () => {
  it("gate-blocking artifact has rationale_policy", () => {
    const project = buildNewCpmaiProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    expect(artifact).not.toBeNull();
    expect(artifact.rationale_policy.required).toBe(true);
  });

  it("fails completion when rationale is required but missing", () => {
    const project = buildNewCpmaiProject("Test", "dev", "solo");
    const artifact = getGateBlockingArtifact(project);
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Cross-track: same evaluator, same fields
// ---------------------------------------------------------------------------

describe("Cross-track rationale evaluator consistency", () => {
  it("all tracks use the same evaluateRationale function", () => {
    const policy = { required: true, min_length: 30, quality_mode: "basic" };
    const result1 = evaluateRationale("", policy);
    const result2 = evaluateRationale("Sufficient rationale text that meets the minimum length requirement.", policy);
    expect(result1.valid).toBe(false);
    expect(result2.valid).toBe(true);
  });

  it("global fallback guidance works when no track-specific override exists", async () => {
    const { getRationaleGuidance, RATIONALE_BASELINE } = await import("../utils/rationaleGuidance.js");
    const guidance = getRationaleGuidance("unknown-template", "unknown-section");
    expect(guidance).toBe(RATIONALE_BASELINE);
  });
});
