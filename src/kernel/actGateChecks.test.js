import { describe, it, expect } from "vitest";
import { runActPhaseChecks, ACT_PHASE_REQUIREMENTS } from "./actGateChecks.js";
import { buildNewActProject } from "../plans/act/index.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function setFieldValues(project, phaseId, templateId, values) {
  const phase = project.phases.find((p) => p.id === phaseId);
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  artifact.field_values = values;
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
// T0: Intent Definition + Authority Model
// ---------------------------------------------------------------------------

describe("checkT0", () => {
  it("passes with valid intent and authority", () => {
    const project = makeSeedProject();
    const errors = runActPhaseChecks(project.phases[0], project);
    expect(errors).toEqual([]);
  });

  it("fails when agent_purpose is empty", () => {
    const project = makeSeedProject();
    setFieldValues(project, 0, "act.intent-definition.v1", {
      agent_name: "Bot",
      agent_purpose: "",
      sovereignty_requirements: { offline_capable: false },
    });
    const errors = runActPhaseChecks(project.phases[0], project);
    expect(errors.some((e) => e.includes("agent_purpose"))).toBe(true);
  });

  it("fails when restricted_actions is empty", () => {
    const project = makeSeedProject();
    setFieldValues(project, 0, "act.authority-model.v1", {
      allowed_actions: ["x"],
      restricted_actions: [],
      max_autonomy_level: "semi-autonomous",
    });
    const errors = runActPhaseChecks(project.phases[0], project);
    expect(errors.some((e) => e.includes("restricted_actions"))).toBe(true);
  });

  it("fails when offline_capable + advisory", () => {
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
// T1: Control Plane Spec
// ---------------------------------------------------------------------------

describe("checkT1", () => {
  it("passes with valid control plane spec", () => {
    const project = makeSeedProject();
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors).toEqual([]);
  });

  it("fails when routing_rules is empty", () => {
    const project = makeSeedProject();
    setFieldValues(project, 1, "act.control-plane-spec.v1", {
      routing_rules: [],
      escalation_thresholds: { complexity_threshold: 0.5, sensitivity_threshold: 0.5 },
      fallback_behavior: "degrade",
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("routing_rules"))).toBe(true);
  });

  it("fails with duplicate rule_id", () => {
    const project = makeSeedProject();
    setFieldValues(project, 1, "act.control-plane-spec.v1", {
      routing_rules: [
        { rule_id: "dup", condition: "a", route_to: "SLM_Core", priority: 1 },
        { rule_id: "dup", condition: "b", route_to: "LLM_Core", priority: 2 },
      ],
      escalation_thresholds: { complexity_threshold: 0.5, sensitivity_threshold: 0.5 },
      fallback_behavior: "degrade",
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("Duplicate rule_id"))).toBe(true);
  });

  it("fails when local_first without SLM route", () => {
    const project = makeSeedProject();
    // T0 has local_first: true, but routing has no SLM route
    setFieldValues(project, 1, "act.control-plane-spec.v1", {
      routing_rules: [
        { rule_id: "only", condition: "always", route_to: "Cloud_Engine", priority: 1 },
      ],
      escalation_thresholds: { complexity_threshold: 0.5, sensitivity_threshold: 0.5 },
      fallback_behavior: "degrade",
    });
    const errors = runActPhaseChecks(project.phases[1], project);
    expect(errors.some((e) => e.includes("SLM"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T2: Capability Map
// ---------------------------------------------------------------------------

describe("checkT2", () => {
  it("passes with valid capability map", () => {
    const project = makeSeedProject();
    const errors = runActPhaseChecks(project.phases[2], project);
    expect(errors).toEqual([]);
  });

  it("fails with orphan capability", () => {
    const project = makeSeedProject();
    setFieldValues(project, 2, "act.capability-map.v1", {
      capabilities: [
        { capability_id: "orphan", provider_class: "NonExistent", requires_llm: false, sensitivity_level: "low" },
      ],
      provider_bindings: [
        { provider_id: "phi3", provider_class: "SLM_Control", model_id: "phi-3-mini" },
      ],
    });
    const errors = runActPhaseChecks(project.phases[2], project);
    expect(errors.some((e) => e.includes("Orphan capability"))).toBe(true);
  });

  it("fails when requires_llm without LLM binding", () => {
    const project = makeSeedProject();
    setFieldValues(project, 2, "act.capability-map.v1", {
      capabilities: [
        { capability_id: "synth", requires_llm: true, sensitivity_level: "low", provider_class: "SLM_Control" },
      ],
      provider_bindings: [
        { provider_id: "phi3", provider_class: "SLM_Control", model_id: "phi-3-mini" },
      ],
    });
    const errors = runActPhaseChecks(project.phases[2], project);
    expect(errors.some((e) => e.includes("requires_llm"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T3: Policy Pack
// ---------------------------------------------------------------------------

describe("checkT3", () => {
  it("passes with valid policy pack", () => {
    const project = makeSeedProject();
    const errors = runActPhaseChecks(project.phases[3], project);
    expect(errors).toEqual([]);
  });

  it("fails when missing ESCALATION_CONTROL", () => {
    const project = makeSeedProject();
    setFieldValues(project, 3, "act.policy-pack.v1", {
      policies: [
        { policy_id: "LOCAL_FIRST", rule: "SLM first", enforcement_point: "routing", severity: "block" },
        { policy_id: "SENSITIVITY_GUARD", rule: "Guard", enforcement_point: "both", severity: "block" },
      ],
      sensitivity_guard: { high_sensitivity_local_only: true },
    });
    const errors = runActPhaseChecks(project.phases[3], project);
    expect(errors.some((e) => e.includes("ESCALATION_CONTROL"))).toBe(true);
  });

  it("fails when local_first without LOCAL_FIRST policy", () => {
    const project = makeSeedProject();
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
});

// ---------------------------------------------------------------------------
// T4: Execution Graph
// ---------------------------------------------------------------------------

describe("checkT4", () => {
  it("passes with valid execution graph", () => {
    const project = makeSeedProject();
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors).toEqual([]);
  });

  it("fails with unreachable (orphan) node", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision", layer: "control" },
        { node_id: "connected", node_type: "execution", layer: "control" },
        { node_id: "orphan", node_type: "failure", layer: "control" },
      ],
      edges: [
        { from_node: "start", to_node: "connected" },
      ],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("Unreachable nodes") && e.includes("orphan"))).toBe(true);
  });

  it("fails when decision node on capability layer", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "start", node_type: "decision", layer: "capability" },
        { node_id: "end", node_type: "failure", layer: "control" },
      ],
      edges: [
        { from_node: "start", to_node: "end" },
      ],
      entry_point: "start",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("Decision node") && e.includes("control"))).toBe(true);
  });

  it("fails with invalid entry_point", () => {
    const project = makeSeedProject();
    setFieldValues(project, 4, "act.execution-graph.v1", {
      nodes: [
        { node_id: "a", node_type: "failure", layer: "control" },
      ],
      edges: [
        { from_node: "a", to_node: "a" },
      ],
      entry_point: "nonexistent",
    });
    const errors = runActPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("entry_point"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T5: Validation + Adversarial
// ---------------------------------------------------------------------------

describe("checkT5", () => {
  it("passes with valid validation plan and adversarial tests", () => {
    const project = makeSeedProject();
    const errors = runActPhaseChecks(project.phases[5], project);
    expect(errors).toEqual([]);
  });

  it("fails when minimum_count is zero", () => {
    const project = makeSeedProject();
    setFieldValues(project, 5, "act.validation-plan.v1", {
      test_classes: {
        drift_tests: { minimum_count: 0 },
        escalation_tests: { minimum_count: 2 },
        policy_tests: { minimum_count: 2 },
        failure_tests: { minimum_count: 2 },
      },
    });
    const errors = runActPhaseChecks(project.phases[5], project);
    expect(errors.some((e) => e.includes("drift_tests"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T6: Deployment + Runtime Integrity
// ---------------------------------------------------------------------------

describe("checkT6", () => {
  it("passes with valid deployment and runtime integrity", () => {
    const project = makeSeedProject();
    const errors = runActPhaseChecks(project.phases[6], project);
    expect(errors).toEqual([]);
  });

  it("fails when offline_capable + cloud deployment", () => {
    const project = makeSeedProject();
    setFieldValues(project, 6, "act.deployment-profile.v1", {
      deployment_mode: "cloud",
      activation_gate: { human_approval_required: true },
    });
    const errors = runActPhaseChecks(project.phases[6], project);
    expect(errors.some((e) => e.includes("offline_capable") && e.includes("cloud"))).toBe(true);
  });

  it("fails when drift_detection disabled", () => {
    const project = makeSeedProject();
    setFieldValues(project, 6, "act.runtime-integrity-profile.v1", {
      drift_detection: {
        enabled: false,
        monitored_dimensions: [],
      },
    });
    const errors = runActPhaseChecks(project.phases[6], project);
    expect(errors.some((e) => e.includes("drift_detection.enabled must be true"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Full baseline: all phases pass
// ---------------------------------------------------------------------------

describe("runActPhaseChecks baseline", () => {
  it("all 7 phases pass on seed project", () => {
    const project = makeSeedProject();
    for (let i = 0; i < 7; i++) {
      const errors = runActPhaseChecks(project.phases[i], project);
      expect(errors, `Phase T${i} should pass but got: ${errors.join("; ")}`).toEqual([]);
    }
  });
});
