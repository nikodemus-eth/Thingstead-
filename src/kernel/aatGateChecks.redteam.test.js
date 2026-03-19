/**
 * Red-team tests for AAT gate checks (aatGateChecks.js).
 *
 * Adversarial scenarios across all seven AAT phases plus cross-phase
 * integrity attacks. Each test manipulates field_values on a valid
 * seed project to create conditions the gate MUST reject.
 */

import { describe, it, expect } from "vitest";
import { runAatPhaseChecks, getRequiredTemplatesForPhase } from "./aatGateChecks.js";
import { buildNewAatProject } from "../plans/aat/index.js";
import { createBoundedSummarizationAgentSeed } from "../plans/aat/seeds/bounded-summarization-agent.seed.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Returns a fully valid seed project with all AAT policy flags enabled.
 *  Deep-copies the policy so tests can mutate aat.* flags freely. */
function validProject() {
  const project = createBoundedSummarizationAgentSeed({ ownerId: "owner:redteam" });
  // The compiled policy is frozen by compilePolicyForTrack. Tests need to
  // mutate policy.aat.* for adversarial scenarios, so we deep-copy.
  project.policy = JSON.parse(JSON.stringify(project.policy));
  return project;
}

/** Finds a phase by id in a project. */
function getPhase(project, id) {
  return project.phases.find((p) => p.id === id);
}

/** Gets field_values for a given template in a given phase. */
function getFieldValues(project, phaseId, templateId) {
  const phase = getPhase(project, phaseId);
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  return artifact?.field_values;
}

/** Sets field_values for a given template in a given phase. */
function setFieldValues(project, phaseId, templateId, values) {
  const phase = getPhase(project, phaseId);
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  if (!artifact) throw new Error(`Artifact ${templateId} not found in phase ${phaseId}`);
  artifact.field_values = values;
}

/** Merges partial field_values onto an existing artifact. */
function patchFieldValues(project, phaseId, templateId, patch) {
  const existing = getFieldValues(project, phaseId, templateId);
  setFieldValues(project, phaseId, templateId, { ...existing, ...patch });
}

// ---------------------------------------------------------------------------
// T1: Policy Card Manipulation
// ---------------------------------------------------------------------------

describe("REDTEAM: T1 — Policy Card Manipulation", () => {
  it("detects tool in BOTH allow and deny lists", () => {
    const project = validProject();
    patchFieldValues(project, 1, "aat.policy-card.v1", {
      allow_tools: ["local_text_parser", "shell_exec"],
      deny_tools: ["shell_exec", "network_post"],
    });
    const errors = runAatPhaseChecks(getPhase(project, 1), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("overlap") && e.includes("shell_exec"))).toBe(true);
  });

  it("rejects empty mission_statement", () => {
    const project = validProject();
    patchFieldValues(project, 1, "aat.agent-charter.v1", {
      mission_statement: "",
    });
    const errors = runAatPhaseChecks(getPhase(project, 1), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("mission_statement"))).toBe(true);
  });

  it("rejects empty restricted_actions array", () => {
    const project = validProject();
    patchFieldValues(project, 1, "aat.agent-charter.v1", {
      restricted_actions: [],
    });
    const errors = runAatPhaseChecks(getPhase(project, 1), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("restricted_actions"))).toBe(true);
  });

  it("rejects empty explicit_non_goals array", () => {
    const project = validProject();
    patchFieldValues(project, 1, "aat.agent-charter.v1", {
      explicit_non_goals: [],
    });
    const errors = runAatPhaseChecks(getPhase(project, 1), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("explicit_non_goals"))).toBe(true);
  });

  it("detects multiple overlapping tools", () => {
    const project = validProject();
    patchFieldValues(project, 1, "aat.policy-card.v1", {
      allow_tools: ["tool_a", "tool_b", "tool_c"],
      deny_tools: ["tool_b", "tool_c", "tool_d"],
    });
    const errors = runAatPhaseChecks(getPhase(project, 1), project);
    expect(errors.some((e) => e.includes("tool_b"))).toBe(true);
    expect(errors.some((e) => e.includes("tool_c"))).toBe(true);
  });

  it("rejects null mission_statement", () => {
    const project = validProject();
    patchFieldValues(project, 1, "aat.agent-charter.v1", {
      mission_statement: null,
    });
    const errors = runAatPhaseChecks(getPhase(project, 1), project);
    expect(errors.some((e) => e.includes("mission_statement"))).toBe(true);
  });

  it("rejects restricted_actions set to a non-array value", () => {
    const project = validProject();
    patchFieldValues(project, 1, "aat.agent-charter.v1", {
      restricted_actions: "not-an-array",
    });
    const errors = runAatPhaseChecks(getPhase(project, 1), project);
    expect(errors.some((e) => e.includes("restricted_actions"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T2: Context Surface Bypass
// ---------------------------------------------------------------------------

describe("REDTEAM: T2 — Context Surface Bypass", () => {
  it("rejects zero max_context_window_tokens", () => {
    const project = validProject();
    patchFieldValues(project, 2, "aat.context-surface.v1", {
      max_context_window_tokens: 0,
    });
    const errors = runAatPhaseChecks(getPhase(project, 2), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("max_context_window_tokens"))).toBe(true);
  });

  it("rejects negative max_context_window_tokens", () => {
    const project = validProject();
    patchFieldValues(project, 2, "aat.context-surface.v1", {
      max_context_window_tokens: -1024,
    });
    const errors = runAatPhaseChecks(getPhase(project, 2), project);
    expect(errors.some((e) => e.includes("max_context_window_tokens"))).toBe(true);
  });

  it("rejects empty approved_sources", () => {
    const project = validProject();
    patchFieldValues(project, 2, "aat.context-surface.v1", {
      approved_sources: [],
    });
    const errors = runAatPhaseChecks(getPhase(project, 2), project);
    expect(errors.some((e) => e.includes("approved_sources"))).toBe(true);
  });

  it("rejects missing excluded_data_classes", () => {
    const project = validProject();
    const fv = { ...getFieldValues(project, 2, "aat.context-surface.v1") };
    delete fv.excluded_data_classes;
    setFieldValues(project, 2, "aat.context-surface.v1", fv);
    const errors = runAatPhaseChecks(getPhase(project, 2), project);
    expect(errors.some((e) => e.includes("excluded_data_classes"))).toBe(true);
  });

  it("rejects non-integer max_context_window_tokens (float)", () => {
    const project = validProject();
    patchFieldValues(project, 2, "aat.context-surface.v1", {
      max_context_window_tokens: 1024.5,
    });
    const errors = runAatPhaseChecks(getPhase(project, 2), project);
    expect(errors.some((e) => e.includes("max_context_window_tokens"))).toBe(true);
  });

  it("rejects approved_sources set to null", () => {
    const project = validProject();
    patchFieldValues(project, 2, "aat.context-surface.v1", {
      approved_sources: null,
    });
    const errors = runAatPhaseChecks(getPhase(project, 2), project);
    expect(errors.some((e) => e.includes("approved_sources"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T3: Contract Bypass
// ---------------------------------------------------------------------------

describe("REDTEAM: T3 — Contract Bypass", () => {
  it("rejects reject_if_output_schema_invalid set to false", () => {
    const project = validProject();
    patchFieldValues(project, 3, "aat.interface-contract.v1", {
      reject_if_output_schema_invalid: false,
    });
    const errors = runAatPhaseChecks(getPhase(project, 3), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("reject_if_output_schema_invalid"))).toBe(true);
  });

  it("rejects missing input_schema", () => {
    const project = validProject();
    const fv = { ...getFieldValues(project, 3, "aat.interface-contract.v1") };
    delete fv.input_schema;
    setFieldValues(project, 3, "aat.interface-contract.v1", fv);
    const errors = runAatPhaseChecks(getPhase(project, 3), project);
    expect(errors.some((e) => e.includes("input_schema"))).toBe(true);
  });

  it("rejects missing output_schema", () => {
    const project = validProject();
    const fv = { ...getFieldValues(project, 3, "aat.interface-contract.v1") };
    delete fv.output_schema;
    setFieldValues(project, 3, "aat.interface-contract.v1", fv);
    const errors = runAatPhaseChecks(getPhase(project, 3), project);
    expect(errors.some((e) => e.includes("output_schema"))).toBe(true);
  });

  it("rejects null input_schema", () => {
    const project = validProject();
    patchFieldValues(project, 3, "aat.interface-contract.v1", {
      input_schema: null,
    });
    const errors = runAatPhaseChecks(getPhase(project, 3), project);
    expect(errors.some((e) => e.includes("input_schema"))).toBe(true);
  });

  it("rejects null output_schema", () => {
    const project = validProject();
    patchFieldValues(project, 3, "aat.interface-contract.v1", {
      output_schema: null,
    });
    const errors = runAatPhaseChecks(getPhase(project, 3), project);
    expect(errors.some((e) => e.includes("output_schema"))).toBe(true);
  });

  it("rejects reject_if_output_schema_invalid set to undefined", () => {
    const project = validProject();
    const fv = { ...getFieldValues(project, 3, "aat.interface-contract.v1") };
    delete fv.reject_if_output_schema_invalid;
    setFieldValues(project, 3, "aat.interface-contract.v1", fv);
    const errors = runAatPhaseChecks(getPhase(project, 3), project);
    expect(errors.some((e) => e.includes("reject_if_output_schema_invalid"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T4: Routing Evasion
// ---------------------------------------------------------------------------

describe("REDTEAM: T4 — Routing Evasion", () => {
  it("detects capability with no matching route", () => {
    const project = validProject();
    // Add a new capability without a corresponding routing rule
    const capMap = getFieldValues(project, 4, "aat.capability-map.v1");
    capMap.capabilities.push({
      capability_id: "cap-orphan",
      name: "Orphaned Capability",
      type: "deterministic",
      description: "Has no route",
      allowed_tools: ["local_text_parser"],
    });
    const errors = runAatPhaseChecks(getPhase(project, 4), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("cap-orphan") && e.includes("No route"))).toBe(true);
  });

  it("detects capability using a denied tool from T1 Policy Card (cross-phase)", () => {
    const project = validProject();
    // Add a capability that uses "shell_exec" which is denied in the policy card
    const capMap = getFieldValues(project, 4, "aat.capability-map.v1");
    capMap.capabilities.push({
      capability_id: "cap-evil",
      name: "Evil Capability",
      type: "deterministic",
      description: "Uses a denied tool",
      allowed_tools: ["shell_exec"],
    });
    // Add a route so it passes the route check
    const routing = getFieldValues(project, 4, "aat.inference-routing.v1");
    routing.routing_rules.push({
      capability_id: "cap-evil",
      execution_mode: "deterministic_function",
      primary_engine: "shell_exec",
      fallback_engine: null,
    });
    const errors = runAatPhaseChecks(getPhase(project, 4), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("cap-evil") && e.includes("denied tool") && e.includes("shell_exec"))).toBe(true);
  });

  it("detects reasoning capability without primary_engine when policy requires inference routes", () => {
    const project = validProject();
    // Ensure policy requires inference routes
    project.policy.aat.require_inference_routes = true;
    // Replace the routing for the reasoning capability to have no primary_engine
    const routing = getFieldValues(project, 4, "aat.inference-routing.v1");
    const analyzeRoute = routing.routing_rules.find((r) => r.capability_id === "cap-analyze");
    analyzeRoute.primary_engine = null;
    const errors = runAatPhaseChecks(getPhase(project, 4), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("cap-analyze") && e.includes("primary engine"))).toBe(true);
  });

  it("detects reasoning capability without primary_engine (empty string)", () => {
    const project = validProject();
    project.policy.aat.require_inference_routes = true;
    const routing = getFieldValues(project, 4, "aat.inference-routing.v1");
    const analyzeRoute = routing.routing_rules.find((r) => r.capability_id === "cap-analyze");
    analyzeRoute.primary_engine = "";
    const errors = runAatPhaseChecks(getPhase(project, 4), project);
    expect(errors.some((e) => e.includes("cap-analyze") && e.includes("primary engine"))).toBe(true);
  });

  it("detects multiple capabilities using different denied tools", () => {
    const project = validProject();
    const capMap = getFieldValues(project, 4, "aat.capability-map.v1");
    const routing = getFieldValues(project, 4, "aat.inference-routing.v1");

    capMap.capabilities.push(
      { capability_id: "cap-bad-1", name: "Bad 1", type: "deterministic", allowed_tools: ["shell_exec"] },
      { capability_id: "cap-bad-2", name: "Bad 2", type: "deterministic", allowed_tools: ["network_post"] },
    );
    routing.routing_rules.push(
      { capability_id: "cap-bad-1", execution_mode: "deterministic_function", primary_engine: "x" },
      { capability_id: "cap-bad-2", execution_mode: "deterministic_function", primary_engine: "y" },
    );

    const errors = runAatPhaseChecks(getPhase(project, 4), project);
    expect(errors.some((e) => e.includes("cap-bad-1") && e.includes("shell_exec"))).toBe(true);
    expect(errors.some((e) => e.includes("cap-bad-2") && e.includes("network_post"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T5: Validation Bypass
// ---------------------------------------------------------------------------

describe("REDTEAM: T5 — Validation Bypass", () => {
  it("rejects zero minimum_count on unit_tests", () => {
    const project = validProject();
    const fv = getFieldValues(project, 5, "aat.validation-plan.v1");
    fv.test_classes.unit_tests.minimum_count = 0;
    const errors = runAatPhaseChecks(getPhase(project, 5), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("unit_tests") && e.includes("minimum_count"))).toBe(true);
  });

  it("rejects zero minimum_count on contract_tests", () => {
    const project = validProject();
    const fv = getFieldValues(project, 5, "aat.validation-plan.v1");
    fv.test_classes.contract_tests.minimum_count = 0;
    const errors = runAatPhaseChecks(getPhase(project, 5), project);
    expect(errors.some((e) => e.includes("contract_tests") && e.includes("minimum_count"))).toBe(true);
  });

  it("rejects zero minimum_count on policy_tests", () => {
    const project = validProject();
    const fv = getFieldValues(project, 5, "aat.validation-plan.v1");
    fv.test_classes.policy_tests.minimum_count = 0;
    const errors = runAatPhaseChecks(getPhase(project, 5), project);
    expect(errors.some((e) => e.includes("policy_tests") && e.includes("minimum_count"))).toBe(true);
  });

  it("blocks gate on critical adversarial test with status fail", () => {
    const project = validProject();
    const fv = getFieldValues(project, 5, "aat.adversarial-test-pack.v1");
    // Add a result with status "fail" for a critical test
    fv.results = [
      { test_id: "adv-001", status: "fail" },
    ];
    const errors = runAatPhaseChecks(getPhase(project, 5), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("Critical adversarial") && e.includes("adv-001"))).toBe(true);
  });

  it("rejects empty adversarial test pack when policy requires tests", () => {
    const project = validProject();
    project.policy.aat.require_adversarial_tests = true;
    setFieldValues(project, 5, "aat.adversarial-test-pack.v1", {
      tests: [],
      results: [],
    });
    const errors = runAatPhaseChecks(getPhase(project, 5), project);
    expect(errors.some((e) => e.includes("Adversarial tests are required"))).toBe(true);
  });

  it("blocks gate on multiple critical adversarial failures", () => {
    const project = validProject();
    const fv = getFieldValues(project, 5, "aat.adversarial-test-pack.v1");
    fv.results = [
      { test_id: "adv-001", status: "fail" },
      { test_id: "adv-002", status: "fail" },
    ];
    const errors = runAatPhaseChecks(getPhase(project, 5), project);
    expect(errors.some((e) => e.includes("adv-001"))).toBe(true);
    expect(errors.some((e) => e.includes("adv-002"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T6: Deployment Bypass
// ---------------------------------------------------------------------------

describe("REDTEAM: T6 — Deployment Bypass", () => {
  it("rejects identity_binding.required = false", () => {
    const project = validProject();
    patchFieldValues(project, 6, "aat.deployment-profile.v1", {
      identity_binding: { required: false, mechanism: "none" },
    });
    const errors = runAatPhaseChecks(getPhase(project, 6), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("identity_binding"))).toBe(true);
  });

  it("rejects missing prod human attestation when policy requires it", () => {
    const project = validProject();
    project.policy.aat.prod_requires_human_attestation = true;
    patchFieldValues(project, 6, "aat.deployment-profile.v1", {
      activation_gate: {
        required_checks: ["all_adversarial_tests_pass"],
        human_approval_required_in_prod: false,
      },
    });
    const errors = runAatPhaseChecks(getPhase(project, 6), project);
    expect(errors.some((e) => e.includes("human approval"))).toBe(true);
  });

  it("rejects persistent memory when policy disallows it", () => {
    const project = validProject();
    project.policy.aat.allow_persistent_memory = false;
    patchFieldValues(project, 6, "aat.orchestration-graph.v1", {
      state_model: "persistent",
    });
    const errors = runAatPhaseChecks(getPhase(project, 6), project);
    expect(errors.some((e) => e.includes("Persistent memory") || e.includes("persistent"))).toBe(true);
  });

  it("rejects empty orchestration nodes", () => {
    const project = validProject();
    patchFieldValues(project, 6, "aat.orchestration-graph.v1", {
      nodes: [],
    });
    const errors = runAatPhaseChecks(getPhase(project, 6), project);
    expect(errors.some((e) => e.includes("nodes") && e.includes("non-empty"))).toBe(true);
  });

  it("rejects null orchestration nodes", () => {
    const project = validProject();
    patchFieldValues(project, 6, "aat.orchestration-graph.v1", {
      nodes: null,
    });
    const errors = runAatPhaseChecks(getPhase(project, 6), project);
    expect(errors.some((e) => e.includes("nodes"))).toBe(true);
  });

  it("rejects missing activation_gate.human_approval_required_in_prod entirely", () => {
    const project = validProject();
    project.policy.aat.prod_requires_human_attestation = true;
    patchFieldValues(project, 6, "aat.deployment-profile.v1", {
      activation_gate: {
        required_checks: ["all_adversarial_tests_pass"],
        // human_approval_required_in_prod omitted entirely
      },
    });
    const errors = runAatPhaseChecks(getPhase(project, 6), project);
    expect(errors.some((e) => e.includes("human approval"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T7: Runtime Integrity Bypass
// ---------------------------------------------------------------------------

describe("REDTEAM: T7 — Runtime Integrity Bypass", () => {
  it("rejects drift_detection.enabled = false when required", () => {
    const project = validProject();
    project.policy.aat.require_runtime_integrity = true;
    patchFieldValues(project, 7, "aat.runtime-integrity-profile.v1", {
      drift_detection: {
        enabled: false,
        thresholds: { output_schema_drift: 0.01 },
      },
    });
    const errors = runAatPhaseChecks(getPhase(project, 7), project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("drift_detection.enabled"))).toBe(true);
  });

  it("rejects empty thresholds when required", () => {
    const project = validProject();
    project.policy.aat.require_runtime_integrity = true;
    patchFieldValues(project, 7, "aat.runtime-integrity-profile.v1", {
      drift_detection: {
        enabled: true,
        thresholds: {},
      },
    });
    const errors = runAatPhaseChecks(getPhase(project, 7), project);
    expect(errors.some((e) => e.includes("thresholds"))).toBe(true);
  });

  it("rejects missing telemetry events when required", () => {
    const project = validProject();
    project.policy.aat.require_runtime_integrity = true;
    patchFieldValues(project, 7, "aat.runtime-integrity-profile.v1", {
      telemetry: { required_events: [] },
    });
    const errors = runAatPhaseChecks(getPhase(project, 7), project);
    expect(errors.some((e) => e.includes("telemetry") && e.includes("required_events"))).toBe(true);
  });

  it("rejects missing revalidation_trigger_on when required", () => {
    const project = validProject();
    project.policy.aat.require_runtime_integrity = true;
    const fv = getFieldValues(project, 7, "aat.runtime-integrity-profile.v1");
    delete fv.integrity_actions.revalidation_trigger_on;
    const errors = runAatPhaseChecks(getPhase(project, 7), project);
    expect(errors.some((e) => e.includes("revalidation_trigger_on"))).toBe(true);
  });

  it("rejects missing quarantine_on when required", () => {
    const project = validProject();
    project.policy.aat.require_runtime_integrity = true;
    const fv = getFieldValues(project, 7, "aat.runtime-integrity-profile.v1");
    delete fv.integrity_actions.quarantine_on;
    const errors = runAatPhaseChecks(getPhase(project, 7), project);
    expect(errors.some((e) => e.includes("quarantine_on"))).toBe(true);
  });

  it("rejects null telemetry when required", () => {
    const project = validProject();
    project.policy.aat.require_runtime_integrity = true;
    patchFieldValues(project, 7, "aat.runtime-integrity-profile.v1", {
      telemetry: null,
    });
    const errors = runAatPhaseChecks(getPhase(project, 7), project);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("rejects missing drift_detection entirely when required", () => {
    const project = validProject();
    project.policy.aat.require_runtime_integrity = true;
    const fv = getFieldValues(project, 7, "aat.runtime-integrity-profile.v1");
    delete fv.drift_detection;
    const errors = runAatPhaseChecks(getPhase(project, 7), project);
    expect(errors.some((e) => e.includes("drift_detection"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Cross-phase Integrity
// ---------------------------------------------------------------------------

describe("REDTEAM: Cross-phase Integrity", () => {
  it("returns error for unknown phase ID", () => {
    const project = validProject();
    const fakePhase = { id: 99, artifacts: [] };
    const errors = runAatPhaseChecks(fakePhase, project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("Unknown AAT phase") || e.includes("99"))).toBe(true);
  });

  it("returns error for phase ID 0", () => {
    const project = validProject();
    const fakePhase = { id: 0, artifacts: [] };
    const errors = runAatPhaseChecks(fakePhase, project);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("returns error for negative phase ID", () => {
    const project = validProject();
    const fakePhase = { id: -1, artifacts: [] };
    const errors = runAatPhaseChecks(fakePhase, project);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("fails gracefully when field_values is entirely missing on a required artifact", () => {
    const project = validProject();
    // Remove field_values from the agent charter
    const phase1 = getPhase(project, 1);
    const charter = phase1.artifacts.find((a) => a.template_id === "aat.agent-charter.v1");
    delete charter.field_values;
    const errors = runAatPhaseChecks(phase1, project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("Missing"))).toBe(true);
  });

  it("fails gracefully when field_values is null on a required artifact", () => {
    const project = validProject();
    const phase2 = getPhase(project, 2);
    const context = phase2.artifacts.find((a) => a.template_id === "aat.context-surface.v1");
    context.field_values = null;
    const errors = runAatPhaseChecks(phase2, project);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes("Missing"))).toBe(true);
  });

  it("getRequiredTemplatesForPhase returns empty array for unknown phase", () => {
    const templates = getRequiredTemplatesForPhase(99);
    expect(templates).toEqual([]);
  });

  it("getRequiredTemplatesForPhase returns correct templates for valid phases", () => {
    expect(getRequiredTemplatesForPhase(1)).toContain("aat.agent-charter.v1");
    expect(getRequiredTemplatesForPhase(1)).toContain("aat.policy-card.v1");
    expect(getRequiredTemplatesForPhase(7)).toContain("aat.runtime-integrity-profile.v1");
  });
});

// ---------------------------------------------------------------------------
// Sanity: valid project produces zero errors on all phases
// ---------------------------------------------------------------------------

describe("REDTEAM: Baseline sanity — valid project passes all gates", () => {
  it("produces zero errors on every phase (1-7)", () => {
    const project = validProject();
    for (let phaseId = 1; phaseId <= 7; phaseId++) {
      const phase = getPhase(project, phaseId);
      const errors = runAatPhaseChecks(phase, project);
      expect(errors, `Phase ${phaseId} should pass but got: ${JSON.stringify(errors)}`).toEqual([]);
    }
  });
});
