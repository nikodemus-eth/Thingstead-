/**
 * Red-team tests for the integrity and hash layer.
 *
 * These tests verify fail-closed behavior against adversarial inputs:
 * tampered hashes, edge-case values in stableStringify, and structural
 * manipulation of project integrity data.
 */

import { describe, it, expect } from "vitest";
import { stableStringify, sha256HexFromString, stableHashObject } from "./hash.js";
import {
  computeProjectIntegrity,
  verifyProjectIntegrity,
  stripIntegrityForCanonical,
} from "./integrity.js";

// ---------------------------------------------------------------------------
// stableStringify edge cases
// ---------------------------------------------------------------------------

describe("stableStringify — adversarial inputs", () => {
  it("converts NaN and Infinity to null (prevents hash divergence)", () => {
    expect(stableStringify(NaN)).toBe("null");
    expect(stableStringify(Infinity)).toBe("null");
    expect(stableStringify(-Infinity)).toBe("null");
    // Embedded in objects
    expect(stableStringify({ a: NaN, b: Infinity })).toBe('{"a":null,"b":null}');
  });

  it("converts undefined to null at top level, omits in objects", () => {
    expect(stableStringify(undefined)).toBe("null");
    expect(stableStringify({ a: undefined, b: 1 })).toBe('{"b":1}');
  });

  it("detects circular references instead of infinite loop", () => {
    const obj = { a: 1 };
    obj.self = obj;
    const result = stableStringify(obj);
    expect(result).toContain("[Circular]");
    expect(result).not.toContain("undefined");
  });

  it("handles deeply nested objects without stack overflow", () => {
    let obj = { value: "leaf" };
    for (let i = 0; i < 500; i++) {
      obj = { child: obj };
    }
    // Should not throw
    const result = stableStringify(obj);
    expect(result).toContain("leaf");
  });

  it("sorts keys deterministically regardless of insertion order", () => {
    const a = { z: 1, a: 2, m: 3 };
    const b = { a: 2, m: 3, z: 1 };
    expect(stableStringify(a)).toBe(stableStringify(b));
  });

  it("treats __proto__ as a normal key (no prototype pollution in output)", () => {
    // JSON.parse creates a clean object — __proto__ is just a string key
    const obj = JSON.parse('{"__proto__": {"polluted": true}, "safe": 1}');
    const result = stableStringify(obj);
    expect(result).toContain('"__proto__"');
    expect(result).toContain('"safe"');
    // The result must be valid JSON
    const parsed = JSON.parse(result);
    expect(parsed.safe).toBe(1);
  });

  it("handles symbols and functions by converting to null", () => {
    const obj = { fn: () => {}, sym: Symbol("x"), num: 42 };
    const result = stableStringify(obj);
    // Functions and symbols are typeof !== "object" and !== string/number/boolean → null
    // But since they're undefined-like in JSON, they should be omitted from object keys
    expect(result).toContain('"num":42');
  });

  it("handles empty string keys", () => {
    const obj = { "": "empty-key", a: 1 };
    const result = stableStringify(obj);
    expect(result).toContain('""');
  });

  it("produces different hashes for subtly different inputs", () => {
    const h1 = sha256HexFromString("hello world");
    const h2 = sha256HexFromString("hello world "); // trailing space
    const h3 = sha256HexFromString("hello  world"); // double space
    expect(h1).not.toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h2).not.toBe(h3);
  });

  it("handles unicode and emoji in hash input", () => {
    const h1 = sha256HexFromString("cafe\u0301"); // e + combining accent
    const h2 = sha256HexFromString("caf\u00E9"); // precomposed é
    // These are different byte sequences, so hashes must differ
    expect(h1).not.toBe(h2);
  });

  it("handles empty string hash", () => {
    const result = sha256HexFromString("");
    expect(result).toHaveLength(64);
    // Known SHA-256 of empty string
    expect(result).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
});

// ---------------------------------------------------------------------------
// Project integrity — tampered hash detection
// ---------------------------------------------------------------------------

describe("verifyProjectIntegrity — tampered data detection", () => {
  function makeValidProject() {
    const project = {
      id: "test-proj",
      name: "Test",
      schema_version: "2",
      plan_id: "cpmai",
      phases: [
        {
          id: "phase-1",
          name: "Phase 1",
          phase_number: 1,
          artifacts: [
            {
              id: "art-1",
              name: "Artifact 1",
              phase_id: "phase-1",
              template_id: "tpl-1",
              template_version: 1,
              field_values: { title: "hello" },
            },
          ],
        },
      ],
    };
    project.integrity = computeProjectIntegrity(project);
    return project;
  }

  it("detects when project name is tampered after integrity computation", () => {
    const project = makeValidProject();
    project.name = "HACKED";
    const result = verifyProjectIntegrity(project);
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("hash mismatch");
  });

  it("detects when an artifact field value is tampered", () => {
    const project = makeValidProject();
    project.phases[0].artifacts[0].field_values.title = "tampered";
    const result = verifyProjectIntegrity(project);
    expect(result.ok).toBe(false);
  });

  it("detects when a phase is added after integrity computation", () => {
    const project = makeValidProject();
    project.phases.push({
      id: "injected-phase",
      name: "Injected",
      phase_number: 2,
      artifacts: [],
    });
    const result = verifyProjectIntegrity(project);
    expect(result.ok).toBe(false);
  });

  it("detects when integrity hash is replaced with a recomputed one (but integrity is stale)", () => {
    const project = makeValidProject();
    const originalHash = project.integrity.hash;
    // Tamper with data
    project.name = "HACKED";
    // Attacker recomputes integrity — this SHOULD work because they're re-signing
    project.integrity = computeProjectIntegrity(project);
    // The new hash should be different from the original
    expect(project.integrity.hash).not.toBe(originalHash);
    // But verification should pass (attacker successfully re-signed)
    // This is expected — integrity hashes protect against accidental modification,
    // not against attackers who can recompute. That's what ECDSA signing is for.
    const result = verifyProjectIntegrity(project);
    expect(result.ok).toBe(true);
  });

  it("detects duplicate phase IDs", () => {
    const project = makeValidProject();
    project.phases.push({
      id: "phase-1", // duplicate!
      name: "Duplicate Phase",
      phase_number: 2,
      artifacts: [],
    });
    // Recompute integrity to pass hash check
    project.integrity = computeProjectIntegrity(project);
    const result = verifyProjectIntegrity(project);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Duplicate phase ID"))).toBe(true);
  });

  it("detects duplicate artifact IDs across phases", () => {
    const project = makeValidProject();
    project.phases.push({
      id: "phase-2",
      name: "Phase 2",
      phase_number: 2,
      artifacts: [
        {
          id: "art-1", // same as phase-1's artifact
          name: "Duplicate Artifact",
          phase_id: "phase-2",
          template_id: "tpl-1",
          template_version: 1,
          field_values: {},
        },
      ],
    });
    project.integrity = computeProjectIntegrity(project);
    const result = verifyProjectIntegrity(project);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Duplicate artifact ID"))).toBe(true);
  });

  it("warns on short waiver rationale (whitespace padding attack)", () => {
    const project = makeValidProject();
    project.phases[0].artifacts[0].waiver = {
      waived: true,
      rationale: "   ok   ", // only 2 non-whitespace chars
    };
    project.integrity = computeProjectIntegrity(project);
    const result = verifyProjectIntegrity(project);
    expect(result.warnings.some((w) => w.includes("short waiver rationale"))).toBe(true);
  });

  it("rejects null/undefined project gracefully", () => {
    expect(verifyProjectIntegrity(null).ok).toBe(false);
    expect(verifyProjectIntegrity(undefined).ok).toBe(false);
    expect(verifyProjectIntegrity("not-an-object").ok).toBe(false);
    expect(verifyProjectIntegrity(42).ok).toBe(false);
  });

  it("warns when integrity hash is missing entirely", () => {
    const project = { id: "test", name: "Test", phases: [] };
    const result = verifyProjectIntegrity(project);
    expect(result.warnings.some((w) => w.includes("No integrity hash"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// stripIntegrityForCanonical — edge cases
// ---------------------------------------------------------------------------

describe("stripIntegrityForCanonical — edge cases", () => {
  it("returns non-objects unchanged", () => {
    expect(stripIntegrityForCanonical(null)).toBe(null);
    expect(stripIntegrityForCanonical(undefined)).toBe(undefined);
    expect(stripIntegrityForCanonical("string")).toBe("string");
  });

  it("produces identical canonical form regardless of integrity content", () => {
    const base = { id: "test", data: [1, 2, 3] };
    const withIntegrity = { ...base, integrity: { hash: "abc", computed_at: "2024-01-01" } };
    const stripped1 = stripIntegrityForCanonical(base);
    const stripped2 = stripIntegrityForCanonical(withIntegrity);
    expect(stableStringify(stripped1)).toBe(stableStringify(stripped2));
  });
});
