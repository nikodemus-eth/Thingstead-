/**
 * Red-team tests for project import validation.
 *
 * Tests adversarial inputs: malformed JSON structures, schema version attacks,
 * prototype pollution attempts, referential integrity violations, and
 * boundary conditions in structural validation.
 */

import { describe, it, expect } from "vitest";
import { validateCoreProject } from "./validateImportedProject.js";

function validate(project, opts = {}) {
  const errors = [];
  const warnings = [];
  validateCoreProject(project, { errors, warnings, opts });
  return { errors, warnings, ok: errors.length === 0 };
}

// ---------------------------------------------------------------------------
// Non-object inputs
// ---------------------------------------------------------------------------

describe("Validation — non-object project inputs", () => {
  it("rejects null project", () => {
    const result = validate(null);
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("not an object");
  });

  it("rejects undefined project", () => {
    const result = validate(undefined);
    expect(result.ok).toBe(false);
  });

  it("rejects string project", () => {
    const result = validate("not a project");
    expect(result.ok).toBe(false);
  });

  it("rejects number project", () => {
    const result = validate(42);
    expect(result.ok).toBe(false);
  });

  it("rejects array project", () => {
    const result = validate([{ id: "phase-1" }]);
    expect(result.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Schema version attacks
// ---------------------------------------------------------------------------

describe("Validation — schema version attacks", () => {
  function minProject(overrides = {}) {
    return {
      id: "test-proj",
      name: "Test Project",
      schema_version: "2",
      plan_id: "cpmai",
      phases: [
        {
          id: "phase-1",
          name: "Phase 1",
          phase_number: 1,
          artifacts: [],
        },
      ],
      ...overrides,
    };
  }

  it("rejects schema version 3 (future version)", () => {
    const result = validate(minProject({ schema_version: "3" }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Unsupported schema_version"))).toBe(true);
  });

  it("rejects schema version 0", () => {
    const result = validate(minProject({ schema_version: "0" }));
    expect(result.ok).toBe(false);
  });

  it("rejects numeric schema version (expects string)", () => {
    // Numeric version gets picked up via legacy path but only "1" or "2" pass
    const result = validate(minProject({ schema_version: undefined, schemaVersion: 99 }));
    expect(result.ok).toBe(false);
  });

  it("rejects missing schema version", () => {
    const result = validate(minProject({ schema_version: undefined }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("missing"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Phase structure attacks
// ---------------------------------------------------------------------------

describe("Validation — phase structure attacks", () => {
  function minProject(overrides = {}) {
    return {
      id: "test-proj",
      name: "Test Project",
      schema_version: "2",
      plan_id: "cpmai",
      phases: [
        {
          id: "phase-1",
          name: "Phase 1",
          phase_number: 1,
          artifacts: [],
        },
      ],
      ...overrides,
    };
  }

  it("rejects empty phases array", () => {
    const result = validate(minProject({ phases: [] }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("length >= 1"))).toBe(true);
  });

  it("rejects phases that is not an array", () => {
    const result = validate(minProject({ phases: { "0": { id: "phase-1" } } }));
    expect(result.ok).toBe(false);
  });

  it("rejects phases with null entries", () => {
    const result = validate(minProject({ phases: [null] }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("invalid"))).toBe(true);
  });

  it("rejects phase with missing id", () => {
    const result = validate(
      minProject({ phases: [{ name: "No ID", phase_number: 1, artifacts: [] }] })
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("missing id"))).toBe(true);
  });

  it("rejects duplicate phase IDs", () => {
    const result = validate(
      minProject({
        phases: [
          { id: "dup", name: "Phase 1", phase_number: 1, artifacts: [] },
          { id: "dup", name: "Phase 2", phase_number: 2, artifacts: [] },
        ],
      })
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Duplicate phase id"))).toBe(true);
  });

  it("rejects duplicate phase numbers", () => {
    const result = validate(
      minProject({
        phases: [
          { id: "p1", name: "Phase 1", phase_number: 1, artifacts: [] },
          { id: "p2", name: "Phase 2", phase_number: 1, artifacts: [] },
        ],
      })
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Duplicate phase_number"))).toBe(true);
  });

  it("rejects non-positive phase number", () => {
    const result = validate(
      minProject({
        phases: [{ id: "p1", name: "Phase 1", phase_number: 0, artifacts: [] }],
      })
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("integer >= 1"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Artifact structure attacks
// ---------------------------------------------------------------------------

describe("Validation — artifact structure attacks", () => {
  function projectWithArtifact(artifact) {
    return {
      id: "test-proj",
      name: "Test",
      schema_version: "2",
      plan_id: "cpmai",
      phases: [
        {
          id: "phase-1",
          name: "Phase 1",
          phase_number: 1,
          artifacts: [artifact],
        },
      ],
    };
  }

  it("rejects artifact with missing id", () => {
    const result = validate(projectWithArtifact({ name: "No ID", phase_id: "phase-1", artifacts: [] }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("missing id"))).toBe(true);
  });

  it("rejects duplicate artifact IDs across phases", () => {
    const project = {
      id: "test-proj",
      name: "Test",
      schema_version: "2",
      plan_id: "cpmai",
      phases: [
        {
          id: "p1", name: "Phase 1", phase_number: 1,
          artifacts: [{ id: "art-dup", name: "Art 1", phase_id: "p1", template_id: "t1", template_version: 1, field_values: {} }],
        },
        {
          id: "p2", name: "Phase 2", phase_number: 2,
          artifacts: [{ id: "art-dup", name: "Art 2", phase_id: "p2", template_id: "t1", template_version: 1, field_values: {} }],
        },
      ],
    };
    const result = validate(project);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Duplicate artifact id"))).toBe(true);
  });

  it("rejects artifact with mismatched phase_id", () => {
    const result = validate(
      projectWithArtifact({
        id: "art-1",
        name: "Art 1",
        phase_id: "wrong-phase",
        template_id: "t1",
        template_version: 1,
        field_values: {},
      })
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("references phase_id"))).toBe(true);
  });

  it("rejects field_values that is an array instead of object", () => {
    const result = validate(
      projectWithArtifact({
        id: "art-1",
        name: "Art 1",
        phase_id: "phase-1",
        template_id: "t1",
        template_version: 1,
        field_values: ["not", "an", "object"],
      })
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("field_values must be an object"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Gate decision validity attacks
// ---------------------------------------------------------------------------

describe("Validation — gate decision attacks", () => {
  function projectWithGate(decision) {
    return {
      id: "test-proj",
      name: "Test",
      schema_version: "2",
      plan_id: "cpmai",
      phases: [
        {
          id: "phase-1",
          name: "Phase 1",
          phase_number: 1,
          artifacts: [],
          goNoGoDecision: decision,
        },
      ],
    };
  }

  it("rejects go decision without decidedAt timestamp", () => {
    const result = validate(projectWithGate({ status: "go" }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("decidedAt"))).toBe(true);
  });

  it("rejects no-go decision without decidedAt timestamp", () => {
    const result = validate(projectWithGate({ status: "no-go" }));
    expect(result.ok).toBe(false);
  });

  it("rejects invalid gate decision status", () => {
    const result = validate(projectWithGate({ status: "maybe" }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Invalid gate decision status"))).toBe(true);
  });

  it("rejects pending decision with non-null decidedAt", () => {
    const result = validate(projectWithGate({ status: "pending", decidedAt: "2025-01-01T00:00:00Z" }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("null/absent when status is pending"))).toBe(true);
  });

  it("accepts valid go decision with proper timestamp (requires exact ISO8601 with ms)", () => {
    // isIso8601 requires exact Date.toISOString() format (with .000Z milliseconds)
    const result = validate(projectWithGate({ status: "go", decidedAt: "2025-01-01T00:00:00.000Z" }));
    // Should not have gate-related errors (may have other warnings)
    expect(result.errors.filter((e) => e.includes("decidedAt"))).toHaveLength(0);
  });

  it("rejects go decision with ISO8601 timestamp missing milliseconds", () => {
    // This is a strict format requirement: isIso8601 uses date.toISOString() === value
    const result = validate(projectWithGate({ status: "go", decidedAt: "2025-01-01T00:00:00Z" }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("decidedAt"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Comment validation attacks
// ---------------------------------------------------------------------------

describe("Validation — comment validation attacks", () => {
  function projectWithComments(comments) {
    return {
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
              name: "Art 1",
              phase_id: "phase-1",
              template_id: "t1",
              template_version: 1,
              field_values: {},
              comments,
            },
          ],
        },
      ],
    };
  }

  it("rejects comment with invalid status", () => {
    const result = validate(projectWithComments([{ status: "deleted", text: "oops" }]));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Invalid comment status"))).toBe(true);
  });

  it("rejects resolved comment without resolved_by", () => {
    const result = validate(
      projectWithComments([{ status: "resolved", resolved_at: "2025-01-01T00:00:00Z" }])
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("resolved_by"))).toBe(true);
  });

  it("rejects resolved comment without valid resolved_at", () => {
    const result = validate(
      projectWithComments([{ status: "resolved", resolved_by: "alice" }])
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("resolved_at"))).toBe(true);
  });

  it("rejects comment with mismatched artifact_id", () => {
    const result = validate(
      projectWithComments([{ status: "open", artifact_id: "wrong-art-id", text: "test" }])
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("artifact_id does not match"))).toBe(true);
  });

  it("rejects non-array comments field", () => {
    const result = validate(projectWithComments("not an array"));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("comments must be an array"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Audit log referential integrity attacks
// ---------------------------------------------------------------------------

describe("Validation — audit log referential integrity", () => {
  function projectWithAuditLog(auditLog) {
    return {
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
            { id: "art-1", name: "Art", phase_id: "phase-1", template_id: "t1", template_version: 1, field_values: {} },
          ],
        },
      ],
      audit_log: auditLog,
    };
  }

  it("rejects audit log entry referencing non-existent phase", () => {
    const result = validate(
      projectWithAuditLog([{ phase_id: "nonexistent-phase", type: "ARTIFACT_COMPLETED" }])
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("unknown phase_id"))).toBe(true);
  });

  it("rejects audit log entry referencing non-existent artifact in valid phase", () => {
    const result = validate(
      projectWithAuditLog([
        { phase_id: "phase-1", artifact_id: "nonexistent-art", type: "ARTIFACT_COMPLETED" },
      ])
    );
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("unknown artifact_id"))).toBe(true);
  });

  it("accepts audit log entry referencing valid phase and artifact", () => {
    const result = validate(
      projectWithAuditLog([
        { phase_id: "phase-1", artifact_id: "art-1", type: "ARTIFACT_COMPLETED" },
      ])
    );
    expect(result.errors.filter((e) => e.includes("audit_log"))).toHaveLength(0);
  });

  it("rejects invalid audit log entry (non-object)", () => {
    const result = validate(projectWithAuditLog([null, "string-entry"]));
    expect(result.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Fail-fast mode
// ---------------------------------------------------------------------------

describe("Validation — fail-fast mode", () => {
  it("stops after first error in fail-fast mode", () => {
    const project = {
      id: "",
      name: "",
      schema_version: "99",
      phases: [],
    };
    const result = validate(project, { failFast: true });
    // Should have stopped early — expect exactly 1 error
    expect(result.errors).toHaveLength(1);
  });

  it("accumulates all errors in normal mode", () => {
    const project = {
      id: "",
      name: "",
      schema_version: "99",
      phases: "not-an-array",
    };
    const result = validate(project, { failFast: false });
    // Should find multiple errors
    expect(result.errors.length).toBeGreaterThan(1);
  });
});
