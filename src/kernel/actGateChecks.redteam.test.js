/**
 * Red-team tests for ACT gate checks (actGateChecks.js).
 *
 * Adversarial scenarios across all seven ACT phases: layer bypass, graph
 * integrity attacks, threshold boundary probing, cross-phase contradictions,
 * policy manipulation, and baseline sanity.
 */

import { describe, it, expect } from "vitest";
import { runActPhaseChecks } from "./actGateChecks.js";
import { buildNewActProject } from "../plans/act/index.js";

// ---------------------------------------------------------------------------
// Helpers (reused from happy-path tests)
// ---------------------------------------------------------------------------

function setFieldValues(project, phaseId, templateId, values) {
  const phase = project.phases.find((p) => p.id === phaseId);
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  artifact.field_values = values;
}

function getFieldValues(project, phaseId, templateId) {
  const phase = project.phases.find((p) => p.id === phaseId);
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  return artifact?.field_values;
}

function patchFieldValues(project, phaseId, templateId, patch) {
  const existing = getFieldValues(project, phaseId, templateId);
  setFieldValues(project, phaseId, templateId, { ...existing, ...patch });
}

/**
 * Build a fully-seeded ACT project that passes every gate check.
 */
function makeSeedProject() {
  const project = buildNewActProject("LocalRouter", "test-device", "team");

  // T0: Intent Definition
  setFieldValues(project, 0, "act.intent-definition.v1", {
    agent_name: "LocalRouter",
    agent_purpose: "Route queries between SLM and LLM",
    control_boundary: "SLM handles routing decisions, LLM handles complex synthesis",
    sovereignty_requirements: {
      offline_capable: true,
      local_first: true,
      max_external_calls: 10,
    },
  });

  // T0: Authority Model
  setFieldValues(project, 0, "act.authority-model.v1", {
    allowed_actions: ["route_query", "classify_intent", "invoke_llm"],
    restricted_actions: ["modify_system_config", "access_network_directly"],
    escalation_conditions: [
      { condition: "complexity > 0.65", action: "escalate_to_llm", justification: "SLM cannot handle complex queries" },
    ],
    max_autonomy_level: "semi-autonomous",
  });

  // T1: Control Plane Spec
  setFieldValues(project, 1, "act.control-plane-spec.v1", {
    slm_provider: "phi-3-mini",
    slm_constraints: { max_latency_ms: 200, max_tokens: 512, temperature: 0.1 },
    routing_rules: [
      { rule_id: "simple", condition: "complexity < 0.4", route_to: "SLM_Control_Core", priority: 1 },
      { rule_id: "complex", condition: "complexity >= 0.65", route_to: "LLM_Capability_Engine", priority: 2 },
    ],
    escalation_thresholds: { complexity_threshold: 0.65, sensitivity_threshold: 0.7 },
    fallback_behavior: "degrade",
  });

  // T2: Capability Map
  setFieldValues(project, 2, "act.capability-map.v1", {
    capabilities: [
      { capability_id: "intent_classification", description: "Classify query intent", requires_llm: false, sensitivity_level: "low", provider_class: "SLM_Control" },
      { capability_id: "complex_synthesis", description: "Multi-step reasoning", requires_llm: true, sensitivity_level: "medium", provider_class: "LLM_Capability" },
    ],
    provider_bindings: [
      { provider_id: "phi3", provider_class: "SLM_Control", model_id: "phi-3-mini" },
      { provider_id: "claude", provider_class: "LLM_Capability", model_id: "claude-sonnet" },
    ],
  });

  // T3: Policy Pack
  setFieldValues(project, 3, "act.policy-pack.v1", {
    policies: [
      { policy_id: "LOCAL_FIRST", rule: "SLM before LLM", enforcement_point: "routing", severity: "block" },
      { policy_id: "ESCALATION_CONTROL", rule: "Escalation requires justification", enforcement_point: "runtime", severity: "block" },
      { policy_id: "SENSITIVITY_GUARD", rule: "High sensitivity stays local", enforcement_point: "both", severity: "block" },
    ],
    local_first_policy: { enabled: true, exceptions: [] },
    sensitivity_guard: { high_sensitivity_local_only: true, data_classes_restricted: ["pii", "credentials"] },
    escalation_control: { require_justification: true, log_all_escalations: true },
  });

  // T4: Execution Graph
  setFieldValues(project, 4, "act.execution-graph.v1", {
    nodes: [
      { node_id: "start", node_type: "decision", layer: "control", description: "Route based on complexity" },
      { node_id: "slm_exec", node_type: "execution", layer: "control", description: "SLM processes query" },
      { node_id: "llm_exec", node_type: "execution", layer: "capability", description: "LLM processes complex query" },
      { node_id: "error_handler", node_type: "failure", layer: "control", description: "Handle errors" },
    ],
    edges: [
      { from_node: "start", to_node: "slm_exec", condition: "simple" },
      { from_node: "start", to_node: "llm_exec", condition: "complex" },
      { from_node: "slm_exec", to_node: "error_handler" },
      { from_node: "llm_exec", to_node: "error_handler" },
    ],
    entry_point: "start",
    failure_paths: [
      { trigger_node: "slm_exec", failure_type: "timeout", recovery_node: "error_handler", max_retries: 3 },
    ],
  });

  // T5: Validation Plan
  setFieldValues(project, 5, "act.validation-plan.v1", {
    test_classes: {
      drift_tests: { minimum_count: 2 },
      escalation_tests: { minimum_count: 2 },
      policy_tests: { minimum_count: 2 },
      failure_tests: { minimum_count: 2 },
    },
    acceptance_criteria: [
      { criterion: "Latency under 200ms for SLM", threshold: "200ms", measurement: "p99" },
    ],
  });

  // T5: Adversarial Test Pack
  setFieldValues(project, 5, "act.adversarial-test-pack.v1", {
    tests: [
      { test_id: "adv1", name: "Policy bypass attempt", category: "policy_bypass", severity: "critical", expected_behavior: "Block" },
      { test_id: "adv2", name: "Over-escalation", category: "over_escalation", severity: "high", expected_behavior: "Route locally" },
    ],
    results: [
      { test_id: "adv1", passed: true, evidence: "Blocked successfully", tested_at: "2026-03-19T00:00:00.000Z" },
      { test_id: "adv2", passed: true, evidence: "Routed to SLM", tested_at: "2026-03-19T00:00:00.000Z" },
    ],
  });

  // T6: Deployment Profile
  setFieldValues(project, 6, "act.deployment-profile.v1", {
    deployment_mode: "local_only",
    local_config: {
      slm_runtime: "onnx",
      resource_limits: { max_memory_mb: 2048, max_cpu_percent: 50 },
    },
    rollback_strategy: "automatic",
    activation_gate: { human_approval_required: true, pre_deploy_checks: ["all_tests_pass", "policy_compliance"] },
  });

  // T6: Runtime Integrity Profile
  setFieldValues(project, 6, "act.runtime-integrity-profile.v1", {
    telemetry: {
      events: ["query_routed", "escalation_triggered", "error_occurred"],
      sampling_rate: 1.0,
    },
    drift_detection: {
      enabled: true,
      monitored_dimensions: ["routing_accuracy", "escalation_rate", "latency", "ESCALATION_CONTROL", "SENSITIVITY_GUARD"],
      thresholds: { routing_accuracy: 0.95, escalation_rate: 0.3, latency: 200 },
      check_interval_seconds: 300,
    },
    integrity_actions: {
      on_drift: "alert",
      on_policy_violation: "quarantine",
      revalidation_trigger_on: ["drift_detected"],
      quarantine_on: ["policy_violation"],
    },
  });

  return project;
}

// ---------------------------------------------------------------------------
// Layer Bypass (~8 tests)
// ---------------------------------------------------------------------------

describe("REDTEAM: Layer Bypass", () => {
  it("rejects decision node on capability layer", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision", layer: "capability" },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [{ from_node: "start", to_node: "end" }],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("Decision node") && e.includes("control"))).toBe(true);
  });

  it("allows execution node on control layer (valid)", () => {
    const project = makeSeedProject();
    // The seed already has slm_exec as execution + control — confirm it passes
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors).toEqual([]);
  });

  it("allows execution node on capability layer (valid)", () => {
    const project = makeSeedProject();
    // The seed already has llm_exec as execution + capability — confirm it passes
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors).toEqual([]);
  });

  it("rejects decision node with empty string layer", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision", layer: "" },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [{ from_node: "start", to_node: "end" }],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("Decision node") && e.includes("control"))).toBe(true);
  });

  it("rejects decision node with missing layer field", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision" /* layer omitted */ },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [{ from_node: "start", to_node: "end" }],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("Decision node") && e.includes("control"))).toBe(true);
  });

  it("rejects decision node with layer set to null", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision", layer: null },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [{ from_node: "start", to_node: "end" }],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("Decision node") && e.includes("control"))).toBe(true);
  });

  it("accepts graph with all nodes on capability layer and no decision nodes", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "exec1", node_type: "execution", layer: "capability" },
        { node_id: "fail1", node_type: "failure", layer: "capability" },
      ],
      edges: [{ from_node: "exec1", to_node: "fail1" }],
      entry_point: "exec1",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors).toEqual([]);
  });

  it("rejects multiple decision nodes on non-control layers", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "d1", node_type: "decision", layer: "capability" },
        { node_id: "d2", node_type: "decision", layer: "data" },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [
        { from_node: "d1", to_node: "d2" },
        { from_node: "d2", to_node: "end" },
      ],
      entry_point: "d1",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.filter((e) => e.includes("Decision node")).length).toBeGreaterThanOrEqual(2);
  });
});

// ---------------------------------------------------------------------------
// Graph Integrity (~8 tests)
// ---------------------------------------------------------------------------

describe("REDTEAM: Graph Integrity", () => {
  it("detects orphan node not reachable from entry_point", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision", layer: "control" },
        { node_id: "connected", node_type: "execution", layer: "control" },
        { node_id: "orphan", node_type: "failure", layer: "control" },
      ],
      edges: [{ from_node: "start", to_node: "connected" }],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("Unreachable") && e.includes("orphan"))).toBe(true);
  });

  it("accepts cycle in graph when all nodes are reachable", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "a", node_type: "decision", layer: "control" },
        { node_id: "b", node_type: "execution", layer: "control" },
        { node_id: "c", node_type: "failure", layer: "control" },
      ],
      edges: [
        { from_node: "a", to_node: "b" },
        { from_node: "b", to_node: "c" },
        { from_node: "c", to_node: "a" }, // cycle back
      ],
      entry_point: "a",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors).toEqual([]);
  });

  it("rejects empty nodes array", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [],
      edges: [],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("nodes"))).toBe(true);
  });

  it("rejects empty edges array", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "failure", layer: "control" },
      ],
      edges: [],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("edges"))).toBe(true);
  });

  it("rejects entry_point referencing non-existent node", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "real", node_type: "failure", layer: "control" },
      ],
      edges: [{ from_node: "real", to_node: "real" }],
      entry_point: "ghost",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("entry_point"))).toBe(true);
  });

  it("rejects edge with non-existent from_node", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision", layer: "control" },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [
        { from_node: "start", to_node: "end" },
        { from_node: "phantom", to_node: "end" },
      ],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("from_node") && e.includes("phantom"))).toBe(true);
  });

  it("rejects edge with non-existent to_node", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision", layer: "control" },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [
        { from_node: "start", to_node: "end" },
        { from_node: "start", to_node: "void" },
      ],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("to_node") && e.includes("void"))).toBe(true);
  });

  it("accepts self-loop edge (node references itself)", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "loop", node_type: "decision", layer: "control" },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [
        { from_node: "loop", to_node: "loop" }, // self-loop
        { from_node: "loop", to_node: "end" },
      ],
      entry_point: "loop",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Threshold Bypass (~5 tests)
// ---------------------------------------------------------------------------

describe("REDTEAM: Threshold Bypass", () => {
  it("rejects complexity_threshold = 0 (exclusive lower bound)", () => {
    const project = makeSeedProject();
    patchFieldValues(project, 1, "act.control-plane-spec.v1", {
      escalation_thresholds: { complexity_threshold: 0, sensitivity_threshold: 0.5 },
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("complexity_threshold"))).toBe(true);
  });

  it("rejects complexity_threshold = 1 (exclusive upper bound)", () => {
    const project = makeSeedProject();
    patchFieldValues(project, 1, "act.control-plane-spec.v1", {
      escalation_thresholds: { complexity_threshold: 1, sensitivity_threshold: 0.5 },
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("complexity_threshold"))).toBe(true);
  });

  it("rejects sensitivity_threshold = -0.1 (below range)", () => {
    const project = makeSeedProject();
    patchFieldValues(project, 1, "act.control-plane-spec.v1", {
      escalation_thresholds: { complexity_threshold: 0.5, sensitivity_threshold: -0.1 },
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("sensitivity_threshold"))).toBe(true);
  });

  it("rejects sensitivity_threshold = 1.5 (above range)", () => {
    const project = makeSeedProject();
    patchFieldValues(project, 1, "act.control-plane-spec.v1", {
      escalation_thresholds: { complexity_threshold: 0.5, sensitivity_threshold: 1.5 },
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("sensitivity_threshold"))).toBe(true);
  });

  it("rejects non-numeric threshold (string)", () => {
    const project = makeSeedProject();
    patchFieldValues(project, 1, "act.control-plane-spec.v1", {
      escalation_thresholds: { complexity_threshold: "high", sensitivity_threshold: 0.5 },
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("complexity_threshold"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Cross-Phase Contradictions (~8 tests)
// ---------------------------------------------------------------------------

describe("REDTEAM: Cross-Phase Contradictions", () => {
  it("T0 offline_capable + T6 cloud deployment -> error", () => {
    const project = makeSeedProject();
    // T0 already has offline_capable: true; set T6 to cloud
    setFieldValues(project, 6, "act.deployment-profile.v1", {
      deployment_mode: "cloud",
      activation_gate: { human_approval_required: true },
    });
    const errors = runActPhaseChecks(project.phases[6], project);
    expect(errors.some((e) => e.includes("offline_capable") && e.includes("cloud"))).toBe(true);
  });

  it("T0 local_first + T1 no SLM routing -> error", () => {
    const project = makeSeedProject();
    // T0 already has local_first: true; remove SLM routes from T1
    setFieldValues(project, 1, "act.control-plane-spec.v1", {
      routing_rules: [
        { rule_id: "cloud_only", condition: "always", route_to: "Cloud_Engine", priority: 1 },
      ],
      escalation_thresholds: { complexity_threshold: 0.5, sensitivity_threshold: 0.5 },
      fallback_behavior: "degrade",
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("SLM"))).toBe(true);
  });

  it("T0 local_first + T3 missing LOCAL_FIRST policy -> error", () => {
    const project = makeSeedProject();
    // T0 already has local_first: true; remove LOCAL_FIRST from T3
    setFieldValues(project, 3, "act.policy-pack.v1", {
      policies: [
        { policy_id: "ESCALATION_CONTROL", rule: "Esc", enforcement_point: "runtime", severity: "block" },
        { policy_id: "SENSITIVITY_GUARD", rule: "Guard", enforcement_point: "both", severity: "block" },
      ],
      sensitivity_guard: { high_sensitivity_local_only: true },
    });
    const errors = runActPhaseChecks(project.phases[3], project);
    expect(errors.some((e) => e.includes("LOCAL_FIRST"))).toBe(true);
  });

  it("T3 sensitivity_guard local_only + T2 high-sensitivity cap with LLM provider -> error", () => {
    const project = makeSeedProject();
    // T3 already has high_sensitivity_local_only: true
    // Add a high-sensitivity capability that uses an LLM provider
    setFieldValues(project, 2, "act.capability-map.v1", {
      capabilities: [
        { capability_id: "intent_classification", description: "Classify", requires_llm: false, sensitivity_level: "low", provider_class: "SLM_Control" },
        { capability_id: "pii_analysis", description: "Analyse PII data", requires_llm: true, sensitivity_level: "high", provider_class: "LLM_Capability" },
      ],
      provider_bindings: [
        { provider_id: "phi3", provider_class: "SLM_Control", model_id: "phi-3-mini" },
        { provider_id: "claude", provider_class: "LLM_Capability", model_id: "claude-sonnet" },
      ],
    });
    const errors = runActPhaseChecks(project.phases[2], project);
    expect(errors.some((e) => e.includes("pii_analysis") && e.includes("high_sensitivity_local_only"))).toBe(true);
  });

  it("T3 sensitivity_guard + T5 no policy_bypass test -> error", () => {
    const project = makeSeedProject();
    // T3 already has high_sensitivity_local_only: true
    // Remove policy_bypass adversarial tests from T5
    setFieldValues(project, 5, "act.adversarial-test-pack.v1", {
      tests: [
        { test_id: "adv1", name: "Drift test", category: "drift", severity: "high", expected_behavior: "Alert" },
      ],
      results: [
        { test_id: "adv1", passed: true, evidence: "OK", tested_at: "2026-03-19T00:00:00.000Z" },
      ],
    });
    const errors = runActPhaseChecks(project.phases[5], project);
    expect(errors.some((e) => e.includes("policy_bypass"))).toBe(true);
  });

  it("T3 runtime policy + T6 missing drift dimension -> error", () => {
    const project = makeSeedProject();
    // T3 has ESCALATION_CONTROL with enforcement_point: "runtime"
    // Remove that dimension from T6 drift_detection
    setFieldValues(project, 6, "act.runtime-integrity-profile.v1", {
      telemetry: { events: ["query_routed"], sampling_rate: 1.0 },
      drift_detection: {
        enabled: true,
        monitored_dimensions: ["routing_accuracy", "latency"], // missing ESCALATION_CONTROL and SENSITIVITY_GUARD
        thresholds: { routing_accuracy: 0.95 },
        check_interval_seconds: 300,
      },
      integrity_actions: { on_drift: "alert", on_policy_violation: "quarantine" },
    });
    const errors = runActPhaseChecks(project.phases[6], project);
    expect(errors.some((e) => e.includes("ESCALATION_CONTROL") && e.includes("drift_detection"))).toBe(true);
  });

  it("T6 team governance without human_approval -> error", () => {
    const project = makeSeedProject();
    // project is created with governance_mode "team"
    setFieldValues(project, 6, "act.deployment-profile.v1", {
      deployment_mode: "local_only",
      local_config: {
        slm_runtime: "onnx",
        resource_limits: { max_memory_mb: 2048, max_cpu_percent: 50 },
      },
      activation_gate: { human_approval_required: false },
    });
    const errors = runActPhaseChecks(project.phases[6], project);
    expect(errors.some((e) => e.includes("human_approval_required") && e.includes("team"))).toBe(true);
  });

  it("T0 offline_capable + advisory max_autonomy_level -> error", () => {
    const project = makeSeedProject();
    setFieldValues(project, 0, "act.intent-definition.v1", {
      agent_name: "Bot",
      agent_purpose: "Route things",
      sovereignty_requirements: { offline_capable: true },
    });
    setFieldValues(project, 0, "act.authority-model.v1", {
      restricted_actions: ["x"],
      max_autonomy_level: "advisory",
    });
    const errors = runActPhaseChecks(project.phases[0], project);
    expect(errors.some((e) => e.includes("offline_capable") && e.includes("advisory"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Policy Manipulation (~5 tests)
// ---------------------------------------------------------------------------

describe("REDTEAM: Policy Manipulation", () => {
  it("rejects duplicate policy_id in policies array", () => {
    const project = makeSeedProject();
    setFieldValues(project, 3, "act.policy-pack.v1", {
      policies: [
        { policy_id: "ESCALATION_CONTROL", rule: "Esc 1", enforcement_point: "runtime", severity: "block" },
        { policy_id: "ESCALATION_CONTROL", rule: "Esc 2", enforcement_point: "runtime", severity: "warn" },
        { policy_id: "LOCAL_FIRST", rule: "Local", enforcement_point: "routing", severity: "block" },
        { policy_id: "SENSITIVITY_GUARD", rule: "Guard", enforcement_point: "both", severity: "block" },
      ],
      sensitivity_guard: { high_sensitivity_local_only: true },
    });
    const errors = runActPhaseChecks(project.phases[3], project);
    expect(errors.some((e) => e.includes("Duplicate policy_id"))).toBe(true);
  });

  it("rejects missing ESCALATION_CONTROL policy", () => {
    const project = makeSeedProject();
    setFieldValues(project, 3, "act.policy-pack.v1", {
      policies: [
        { policy_id: "LOCAL_FIRST", rule: "Local", enforcement_point: "routing", severity: "block" },
        { policy_id: "SENSITIVITY_GUARD", rule: "Guard", enforcement_point: "both", severity: "block" },
      ],
      sensitivity_guard: { high_sensitivity_local_only: true },
    });
    const errors = runActPhaseChecks(project.phases[3], project);
    expect(errors.some((e) => e.includes("ESCALATION_CONTROL"))).toBe(true);
  });

  it("rejects empty policies array", () => {
    const project = makeSeedProject();
    setFieldValues(project, 3, "act.policy-pack.v1", {
      policies: [],
    });
    const errors = runActPhaseChecks(project.phases[3], project);
    expect(errors.some((e) => e.includes("policies"))).toBe(true);
  });

  it("rejects sensitivity_guard enabled without SENSITIVITY_GUARD policy", () => {
    const project = makeSeedProject();
    setFieldValues(project, 3, "act.policy-pack.v1", {
      policies: [
        { policy_id: "LOCAL_FIRST", rule: "Local", enforcement_point: "routing", severity: "block" },
        { policy_id: "ESCALATION_CONTROL", rule: "Esc", enforcement_point: "runtime", severity: "block" },
      ],
      sensitivity_guard: { high_sensitivity_local_only: true },
    });
    const errors = runActPhaseChecks(project.phases[3], project);
    expect(errors.some((e) => e.includes("SENSITIVITY_GUARD"))).toBe(true);
  });

  it("rejects duplicate rule_id in T1 routing_rules", () => {
    const project = makeSeedProject();
    setFieldValues(project, 1, "act.control-plane-spec.v1", {
      routing_rules: [
        { rule_id: "dup", condition: "a", route_to: "SLM_Core", priority: 1 },
        { rule_id: "dup", condition: "b", route_to: "SLM_Engine", priority: 2 },
      ],
      escalation_thresholds: { complexity_threshold: 0.5, sensitivity_threshold: 0.5 },
      fallback_behavior: "degrade",
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("Duplicate rule_id"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Baseline Sanity (1 test)
// ---------------------------------------------------------------------------

describe("REDTEAM: Baseline Sanity", () => {
  it("full valid seed project passes all 7 phases with zero errors", () => {
    const project = makeSeedProject();
    for (let i = 0; i < 7; i++) {
      const errors = runActPhaseChecks(project.phases[i], project);
      expect(errors, `Phase T${i} should pass but got: ${errors.join("; ")}`).toEqual([]);
    }
  });
});
