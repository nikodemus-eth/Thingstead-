/**
 * Red-team tests for policy enforcement.
 *
 * Tests adversarial inputs: Unicode whitespace bypass, negative constraint
 * values, NaN injection, missing fields, and fail-closed behavior.
 */

import { describe, it, expect } from "vitest";
import { enforcePolicy, PolicyAction } from "./policyEnforcer.js";
import { compilePolicy, resolveConstraint, resolveWaiverMinLength, compilePolicyForTrack, revisePolicy } from "./policy.js";
import { DEFAULT_POLICY } from "./policySchema.js";

// ---------------------------------------------------------------------------
// Fail-closed behavior
// ---------------------------------------------------------------------------

describe("Policy enforcement — fail-closed invariants", () => {
  it("denies null action", () => {
    const result = enforcePolicy(null, null);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("fail-closed");
  });

  it("denies undefined action", () => {
    const result = enforcePolicy(undefined, null);
    expect(result.allowed).toBe(false);
  });

  it("denies action with missing type", () => {
    const result = enforcePolicy({ rationale: "test" }, null);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("no type");
  });

  it("denies unknown action type", () => {
    const result = enforcePolicy({ type: "HACK_THE_PLANET" }, null);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("Unknown policy action type");
  });

  it("denies action type that is close to but not exactly a valid type", () => {
    const result = enforcePolicy({ type: "APPLY_WAIVER " }, null); // trailing space
    expect(result.allowed).toBe(false);
  });

  it("denies action type with different casing", () => {
    const result = enforcePolicy({ type: "apply_waiver" }, null); // lowercase
    expect(result.allowed).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Waiver rationale — whitespace bypass attacks
// ---------------------------------------------------------------------------

describe("Policy enforcement — waiver rationale whitespace attacks", () => {
  const waiverAction = (rationale) => ({
    type: PolicyAction.APPLY_WAIVER,
    phaseId: "phase-1",
    artifactId: "art-1",
    rationale,
    phaseWaiverCount: 0,
  });

  it("rejects rationale that is all ASCII spaces", () => {
    const result = enforcePolicy(waiverAction("                              "), null);
    expect(result.allowed).toBe(false);
  });

  it("rejects rationale that is all tabs and newlines", () => {
    const result = enforcePolicy(waiverAction("\t\t\t\n\n\n\r\r\r\t\t\t\n\n\n\r\r\r\t\t"), null);
    expect(result.allowed).toBe(false);
  });

  it("counts zero-width spaces as non-whitespace (known limitation)", () => {
    // \u200B = zero-width space. JS \s does NOT match it.
    // This is a known limitation — the rationale "looks" empty but passes the check.
    // This test documents the behavior for future hardening.
    const zeroWidthRationale = "\u200B".repeat(20);
    const result = enforcePolicy(waiverAction(zeroWidthRationale), null);
    // Currently passes because \u200B is not matched by \s
    // This documents a real attack vector that could be hardened
    expect(result.allowed).toBe(true);
  });

  it("rejects rationale with mixed visible + invisible chars below threshold", () => {
    // 5 real chars + 15 spaces = only 5 non-whitespace
    const result = enforcePolicy(waiverAction("hello               "), null);
    expect(result.allowed).toBe(false);
  });

  it("accepts rationale with exactly 20 non-whitespace chars surrounded by whitespace", () => {
    const result = enforcePolicy(waiverAction("   12345678901234567890   "), null);
    expect(result.allowed).toBe(true);
  });

  it("rejects non-string rationale", () => {
    const result = enforcePolicy(waiverAction(12345678901234567890), null);
    expect(result.allowed).toBe(false);
  });

  it("rejects null rationale", () => {
    const result = enforcePolicy(waiverAction(null), null);
    expect(result.allowed).toBe(false);
  });

  it("rejects array rationale", () => {
    const result = enforcePolicy(waiverAction(["a".repeat(20)]), null);
    expect(result.allowed).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Gate decision — solo attestation bypass
// ---------------------------------------------------------------------------

describe("Policy enforcement — gate decision adversarial inputs", () => {
  const gateAction = (overrides) => ({
    type: PolicyAction.DECIDE_GATE,
    phaseId: "phase-1",
    decision: "go",
    governanceMode: "solo",
    notes: "This is a sufficient attestation for the go decision in solo mode.",
    hasPriorNoGo: false,
    ...overrides,
  });

  it("rejects solo go decision with empty notes", () => {
    const result = enforcePolicy(gateAction({ notes: "" }), null);
    expect(result.allowed).toBe(false);
  });

  it("rejects solo go decision with whitespace-only notes", () => {
    const result = enforcePolicy(gateAction({ notes: "   \t\n   \t\n   \t\n   \t\n" }), null);
    expect(result.allowed).toBe(false);
  });

  it("rejects solo go decision with non-string notes", () => {
    const result = enforcePolicy(gateAction({ notes: 999 }), null);
    expect(result.allowed).toBe(false);
  });

  it("allows no-go decision without notes (no attestation needed for no-go)", () => {
    const result = enforcePolicy(gateAction({ decision: "no-go", notes: "" }), null);
    expect(result.allowed).toBe(true);
  });

  it("blocks go after prior no-go when policy disallows continuation", () => {
    const policy = {
      ...DEFAULT_POLICY,
      gate: { ...DEFAULT_POLICY.gate, allow_no_go_continue: false },
    };
    const result = enforcePolicy(gateAction({ hasPriorNoGo: true }), policy);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("prior no-go");
  });

  it("allows go after prior no-go when policy permits continuation", () => {
    const policy = {
      ...DEFAULT_POLICY,
      gate: { ...DEFAULT_POLICY.gate, allow_no_go_continue: true },
    };
    const result = enforcePolicy(
      gateAction({
        hasPriorNoGo: true,
        notes: "Resolved the issue and proceeding with corrective actions in place.",
      }),
      policy
    );
    expect(result.allowed).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Waiver budget — edge cases
// ---------------------------------------------------------------------------

describe("Policy enforcement — waiver budget edge cases", () => {
  const waiverAction = (phaseWaiverCount, maxPerPhase) => ({
    action: {
      type: PolicyAction.APPLY_WAIVER,
      phaseId: "phase-1",
      artifactId: "art-1",
      rationale: "a]".repeat(20), // 40 non-whitespace chars
      phaseWaiverCount,
    },
    policy: maxPerPhase !== undefined
      ? { ...DEFAULT_POLICY, waiver: { ...DEFAULT_POLICY.waiver, max_per_phase: maxPerPhase } }
      : null,
  });

  it("blocks waiver when budget is exactly exhausted (count === max)", () => {
    const { action, policy } = waiverAction(3, 3);
    const result = enforcePolicy(action, policy);
    expect(result.allowed).toBe(false);
  });

  it("allows waiver when count is one below budget", () => {
    const { action, policy } = waiverAction(2, 3);
    const result = enforcePolicy(action, policy);
    expect(result.allowed).toBe(true);
  });

  it("allows waiver when max_per_phase is null (unlimited)", () => {
    const { action, policy } = waiverAction(100, null);
    const result = enforcePolicy(action, policy);
    expect(result.allowed).toBe(true);
  });

  it("allows waiver when max_per_phase is undefined (unlimited via default)", () => {
    const { action } = waiverAction(100);
    const result = enforcePolicy(action, null);
    expect(result.allowed).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Policy compilation — adversarial overrides
// ---------------------------------------------------------------------------

describe("Policy compilation — adversarial overrides", () => {
  it("validates policy after compilation (rejects invalid version)", () => {
    const result = compilePolicy({ version: -1 });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("validates policy with non-integer version", () => {
    const result = compilePolicy({ version: 1.5 });
    expect(result.valid).toBe(false);
  });

  it("falls back to default for missing constraint paths", () => {
    const value = resolveConstraint(null, "waiver.rationale_min_length");
    expect(typeof value).toBe("number");
    expect(value).toBeGreaterThan(0);
  });

  it("falls back to default for deeply nested missing paths", () => {
    const value = resolveConstraint({}, "waiver.friction.core.rationale_min_length");
    // Should fall back to DEFAULT_POLICY value
    const defaultValue = resolveConstraint(DEFAULT_POLICY, "waiver.friction.core.rationale_min_length");
    expect(value).toBe(defaultValue);
  });

  it("KNOWN BUG: resolveConstraint infinite recurses on path missing from DEFAULT_POLICY", () => {
    // resolveConstraint falls back to DEFAULT_POLICY when a path is missing,
    // but if the path also doesn't exist in DEFAULT_POLICY, it recurses
    // infinitely (line 110 doesn't guard against source === DEFAULT_POLICY).
    // This is triggered by unknown categories in resolveWaiverMinLength.
    expect(() => {
      resolveWaiverMinLength(null, "nonexistent_category");
    }).toThrow(/Maximum call stack/);
  });

  it("handles resolveWaiverMinLength with null category", () => {
    const result = resolveWaiverMinLength(null, null);
    expect(typeof result).toBe("number");
  });

  it("revises policy with version increment", () => {
    const original = DEFAULT_POLICY;
    const revised = revisePolicy(original, { waiver: { rationale_min_length: 50 } });
    expect(revised.policy.version).toBe(original.version + 1);
  });

  it("handles revisePolicy from null base", () => {
    const revised = revisePolicy(null, { version: 1 });
    expect(revised.policy).toBeDefined();
    expect(revised.valid).toBe(true);
  });
});
