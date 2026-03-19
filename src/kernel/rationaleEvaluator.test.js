import { describe, it, expect } from "vitest";
import { evaluateRationale, defaultAatRationalePolicy } from "./rationaleEvaluator.js";
import { isArtifactComplete, evaluateArtifactRationale } from "./artifactEvaluator.js";
import { buildNewAatProject } from "../plans/aat/index.js";

describe("evaluateRationale", () => {
  const basicPolicy = { required: true, min_length: 30, quality_mode: "basic" };
  const strictPolicy = { required: true, min_length: 50, quality_mode: "strict" };

  it("passes valid rationale in basic mode", () => {
    const result = evaluateRationale(
      "This agent charter defines the authority model for a bounded summarization agent.",
      basicPolicy
    );
    expect(result.valid).toBe(true);
    expect(result.messages).toEqual([]);
  });

  it("fails when rationale is required but missing", () => {
    const result = evaluateRationale("", basicPolicy);
    expect(result.valid).toBe(false);
    expect(result.messages).toContain("Rationale is required.");
  });

  it("fails when rationale is required but null", () => {
    const result = evaluateRationale(null, basicPolicy);
    expect(result.valid).toBe(false);
  });

  it("fails when rationale is below minimum length", () => {
    const result = evaluateRationale("Too short.", basicPolicy);
    expect(result.valid).toBe(false);
    expect(result.messages[0]).toContain("below minimum length");
  });

  it("rejects zero-width whitespace as missing content", () => {
    const result = evaluateRationale("\u200B".repeat(35), basicPolicy);
    expect(result.valid).toBe(false);
    expect(result.messages).toContain("Rationale is required.");
  });

  it("rejects heading-only content", () => {
    const result = evaluateRationale("Why this matters", basicPolicy);
    expect(result.valid).toBe(false);
    expect(result.messages.some((m) => m.includes("heading text"))).toBe(true);
  });

  it("rejects placeholder text in strict mode", () => {
    const result = evaluateRationale("n/a", strictPolicy);
    expect(result.valid).toBe(false);
    expect(result.messages.some((m) => m.includes("placeholder"))).toBe(true);
  });

  it("rejects 'tbd' in strict mode", () => {
    const result = evaluateRationale("tbd", strictPolicy);
    expect(result.valid).toBe(false);
  });

  it("allows placeholder text in basic mode (only fails on length)", () => {
    const result = evaluateRationale("n/a", basicPolicy);
    // "n/a" has 2 non-whitespace chars, below min_length 30
    expect(result.valid).toBe(false);
    expect(result.messages.some((m) => m.includes("below minimum length"))).toBe(true);
    // Should NOT contain "placeholder" message in basic mode
    expect(result.messages.some((m) => m.includes("placeholder"))).toBe(false);
  });

  it("passes when not required and empty", () => {
    const result = evaluateRationale("", { required: false, min_length: 30 });
    expect(result.valid).toBe(true);
  });

  it("passes when no policy provided", () => {
    const result = evaluateRationale("anything", null);
    expect(result.valid).toBe(true);
  });
});

describe("evaluateArtifactRationale", () => {
  it("returns valid when no rationale_policy exists", () => {
    const result = evaluateArtifactRationale({ rationale: "" }, null);
    expect(result.valid).toBe(true);
    expect(result.required).toBe(false);
  });

  it("reads rationale_policy from artifact when template is null", () => {
    const artifact = {
      rationale: "",
      rationale_policy: { required: true, min_length: 30, quality_mode: "basic" },
    };
    const result = evaluateArtifactRationale(artifact, null);
    expect(result.required).toBe(true);
    expect(result.valid).toBe(false);
    expect(result.messages).toContain("Rationale is required.");
  });

  it("treats zero-width whitespace as not present", () => {
    const artifact = {
      rationale: "\u200B".repeat(35),
      rationale_policy: { required: true, min_length: 30, quality_mode: "basic" },
    };
    const result = evaluateArtifactRationale(artifact, null);
    expect(result.present).toBe(false);
    expect(result.valid).toBe(false);
  });
});

describe("isArtifactComplete with rationale_policy", () => {
  it("returns false when rationale is required but missing on AAT artifact", () => {
    const project = buildNewAatProject("Test", "dev", "solo");
    const artifact = project.phases[0].artifacts[0]; // Agent Charter
    // artifact.rationale is "" and rationale_policy.required is true
    expect(artifact.rationale_policy).toBeDefined();
    expect(artifact.rationale_policy.required).toBe(true);
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(false);
  });

  it("returns true when rationale meets requirements", () => {
    const project = buildNewAatProject("Test", "dev", "solo");
    const artifact = project.phases[0].artifacts[0]; // Agent Charter
    artifact.rationale = "This charter defines the bounded summarization agent's authority model, scope, and operational constraints.";
    artifact.notes = "Detailed notes for non-templated completion.";
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(true);
  });

  it("returns false when strict mode artifact has placeholder rationale", () => {
    const project = buildNewAatProject("Test", "dev", "solo");
    const artifact = project.phases[0].artifacts[1]; // Policy Card (strict)
    artifact.rationale = "tbd";
    artifact.notes = "Sufficient notes content for non-templated completion requirement.";
    const complete = isArtifactComplete(artifact, null, "missing", null);
    expect(complete).toBe(false);
  });
});

describe("defaultAatRationalePolicy", () => {
  it("requires rationale for gate-blocking artifacts", () => {
    const policy = defaultAatRationalePolicy(true, false);
    expect(policy.required).toBe(true);
    expect(policy.min_length).toBe(30);
    expect(policy.quality_mode).toBe("basic");
  });

  it("uses strict mode for high-risk artifacts", () => {
    const policy = defaultAatRationalePolicy(true, true);
    expect(policy.min_length).toBe(50);
    expect(policy.quality_mode).toBe("strict");
  });
});
