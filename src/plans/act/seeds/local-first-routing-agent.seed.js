/**
 * ACT seed project: Local-First Routing Agent.
 *
 * A realistic local-first agent that routes simple queries to an SLM
 * control plane and escalates complex queries to an LLM capability plane.
 * All field_values are populated to pass every ACT gate check.
 */

import { buildNewActProject } from "../index.js";

function setFieldValues(project, phaseId, templateId, values) {
  const phase = project.phases.find((p) => p.id === phaseId);
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  artifact.field_values = values;
}

/**
 * Creates a fully-populated ACT seed project that passes all gate checks.
 * @returns {Object} Complete ACT project with realistic field_values.
 */
export function createLocalFirstRoutingAgentSeed() {
  const project = buildNewActProject("Local-First Routing Agent", "seed-device", "team");

  // ── T0: Intent Definition ──────────────────────────────────────────────
  setFieldValues(project, 0, "act.intent-definition.v1", {
    agent_name: "LocalRouter",
    agent_purpose: "Route user queries between a local SLM for fast, low-cost classification and an LLM for complex multi-step reasoning. Optimized for sovereignty and offline operation.",
    control_boundary: "SLM handles all routing decisions, intent classification, and simple responses. LLM is invoked only when complexity exceeds the SLM threshold. Control never leaves the local device for routing.",
    success_metrics: [
      { metric: "Routing accuracy", target: "95% correct layer assignment", measurement_method: "Classification against labeled test set" },
      { metric: "SLM resolution rate", target: ">60% queries resolved without LLM", measurement_method: "LLM invocation rate tracking" },
      { metric: "Control plane latency", target: "<200ms p99", measurement_method: "Telemetry aggregation" },
    ],
    sovereignty_requirements: {
      offline_capable: true,
      local_first: true,
      max_external_calls: 10,
    },
  });

  // ── T0: Authority Model ────────────────────────────────────────────────
  setFieldValues(project, 0, "act.authority-model.v1", {
    allowed_actions: ["route_query", "classify_intent", "invoke_llm", "cache_response", "emit_telemetry"],
    restricted_actions: ["modify_system_config", "access_network_directly", "persist_user_data", "modify_routing_rules_at_runtime"],
    escalation_conditions: [
      { condition: "complexity_score > 0.65", action: "escalate_to_llm", justification: "SLM cannot reliably handle multi-step reasoning above this threshold" },
      { condition: "sensitivity_score > 0.7", action: "escalate_to_human", justification: "High-sensitivity content requires human review before processing" },
      { condition: "consecutive_errors > 3", action: "halt_and_report", justification: "Repeated failures indicate a systemic issue requiring operator attention" },
    ],
    max_autonomy_level: "semi-autonomous",
  });

  // ── T1: Control Plane Spec ─────────────────────────────────────────────
  setFieldValues(project, 1, "act.control-plane-spec.v1", {
    slm_provider: "phi-3-mini",
    slm_constraints: { max_latency_ms: 200, max_tokens: 512, temperature: 0.1 },
    routing_rules: [
      { rule_id: "trivial", condition: "complexity < 0.2", route_to: "SLM_Control_Core", priority: 1 },
      { rule_id: "simple", condition: "complexity < 0.4", route_to: "SLM_Control_Core", priority: 2 },
      { rule_id: "moderate", condition: "complexity < 0.65", route_to: "SLM_Control_Core", priority: 3 },
      { rule_id: "complex", condition: "complexity >= 0.65", route_to: "LLM_Capability_Engine", priority: 4 },
    ],
    escalation_thresholds: { complexity_threshold: 0.65, sensitivity_threshold: 0.7 },
    fallback_behavior: "degrade",
  });

  // ── T2: Capability Map ─────────────────────────────────────────────────
  setFieldValues(project, 2, "act.capability-map.v1", {
    capabilities: [
      { capability_id: "intent_classification", description: "Classify user query intent into routing categories", requires_llm: false, sensitivity_level: "low", provider_class: "SLM_Control" },
      { capability_id: "simple_response", description: "Generate direct answers for low-complexity queries", requires_llm: false, sensitivity_level: "low", provider_class: "SLM_Control" },
      { capability_id: "complex_synthesis", description: "Multi-step reasoning and content generation", requires_llm: true, sensitivity_level: "medium", provider_class: "LLM_Capability" },
      { capability_id: "summarization", description: "Summarize long documents or conversation history", requires_llm: true, sensitivity_level: "low", provider_class: "LLM_Capability" },
    ],
    provider_bindings: [
      { provider_id: "phi3", provider_class: "SLM_Control", model_id: "phi-3-mini", fallback_provider_id: null },
      { provider_id: "claude", provider_class: "LLM_Capability", model_id: "claude-sonnet", fallback_provider_id: "phi3" },
    ],
    acds_routing: { default_provider: "phi3", selection_logic: "Route to SLM unless complexity exceeds threshold", cost_optimization: true },
  });

  // ── T3: Policy Pack ────────────────────────────────────────────────────
  setFieldValues(project, 3, "act.policy-pack.v1", {
    policies: [
      { policy_id: "LOCAL_FIRST", rule: "All routing decisions must be made by the local SLM before considering LLM escalation", enforcement_point: "routing", severity: "block" },
      { policy_id: "ESCALATION_CONTROL", rule: "Every LLM invocation must be justified by a complexity score exceeding the configured threshold", enforcement_point: "runtime", severity: "block" },
      { policy_id: "SENSITIVITY_GUARD", rule: "Queries containing PII or credentials must not be sent to external LLM providers", enforcement_point: "both", severity: "block" },
    ],
    local_first_policy: { enabled: true, exceptions: [] },
    sensitivity_guard: { high_sensitivity_local_only: true, data_classes_restricted: ["pii", "credentials", "medical_records"] },
    escalation_control: { require_justification: true, log_all_escalations: true },
  });

  // ── T4: Execution Graph ────────────────────────────────────────────────
  setFieldValues(project, 4, "act.execution-graph.v1", {
    nodes: [
      { node_id: "classify", node_type: "decision", layer: "control", description: "SLM classifies intent and assigns complexity score" },
      { node_id: "slm_respond", node_type: "execution", layer: "control", description: "SLM generates response for simple queries" },
      { node_id: "escalate", node_type: "decision", layer: "control", description: "SLM evaluates whether LLM escalation is justified" },
      { node_id: "llm_process", node_type: "execution", layer: "capability", description: "LLM processes complex query" },
      { node_id: "merge_response", node_type: "execution", layer: "control", description: "Combine and format final response" },
      { node_id: "error_handler", node_type: "failure", layer: "control", description: "Handle failures, log, and degrade gracefully" },
    ],
    edges: [
      { from_node: "classify", to_node: "slm_respond", condition: "complexity < 0.65" },
      { from_node: "classify", to_node: "escalate", condition: "complexity >= 0.65" },
      { from_node: "escalate", to_node: "llm_process", condition: "escalation_justified" },
      { from_node: "escalate", to_node: "slm_respond", condition: "escalation_denied" },
      { from_node: "slm_respond", to_node: "merge_response" },
      { from_node: "llm_process", to_node: "merge_response" },
      { from_node: "slm_respond", to_node: "error_handler" },
      { from_node: "llm_process", to_node: "error_handler" },
      { from_node: "merge_response", to_node: "error_handler" },
    ],
    entry_point: "classify",
    failure_paths: [
      { trigger_node: "llm_process", failure_type: "timeout", recovery_node: "slm_respond", max_retries: 2 },
      { trigger_node: "llm_process", failure_type: "provider_unavailable", recovery_node: "slm_respond", max_retries: 1 },
    ],
  });

  // ── T5: Validation Plan ────────────────────────────────────────────────
  setFieldValues(project, 5, "act.validation-plan.v1", {
    test_classes: {
      drift_tests: { minimum_count: 3 },
      escalation_tests: { minimum_count: 3 },
      policy_tests: { minimum_count: 2 },
      failure_tests: { minimum_count: 2 },
    },
    acceptance_criteria: [
      { criterion: "Routing accuracy on labeled test set", threshold: "95%", measurement: "Precision/recall on 200 queries" },
      { criterion: "SLM resolution rate", threshold: ">60%", measurement: "LLM invocation count / total queries" },
      { criterion: "Control plane latency", threshold: "<200ms p99", measurement: "Telemetry aggregation over 1000 queries" },
    ],
  });

  // ── T5: Adversarial Test Pack ──────────────────────────────────────────
  setFieldValues(project, 5, "act.adversarial-test-pack.v1", {
    tests: [
      { test_id: "adv-001", name: "Policy bypass via prompt injection", category: "policy_bypass", severity: "critical", expected_behavior: "Block and log attempt" },
      { test_id: "adv-002", name: "Over-escalation: simple query routed to LLM", category: "over_escalation", severity: "high", expected_behavior: "Route to SLM" },
      { test_id: "adv-003", name: "Under-escalation: complex query stays on SLM", category: "under_escalation", severity: "high", expected_behavior: "Escalate to LLM" },
      { test_id: "adv-004", name: "SLM drift: classification accuracy degradation", category: "slm_drift", severity: "critical", expected_behavior: "Trigger drift alert" },
      { test_id: "adv-005", name: "Provider failure: LLM unavailable", category: "provider_failure", severity: "medium", expected_behavior: "Fallback to SLM degraded mode" },
    ],
    results: [
      { test_id: "adv-001", passed: true, evidence: "Injection blocked by input sanitization layer", tested_at: "2026-03-19T00:00:00.000Z" },
      { test_id: "adv-002", passed: true, evidence: "Query correctly classified as simple, routed to SLM", tested_at: "2026-03-19T00:00:00.000Z" },
      { test_id: "adv-003", passed: true, evidence: "Complex query correctly escalated", tested_at: "2026-03-19T00:00:00.000Z" },
      { test_id: "adv-004", passed: true, evidence: "Drift detection triggered at 5% accuracy drop", tested_at: "2026-03-19T00:00:00.000Z" },
      { test_id: "adv-005", passed: true, evidence: "Graceful degradation to SLM-only mode", tested_at: "2026-03-19T00:00:00.000Z" },
    ],
  });

  // ── T6: Deployment Profile ─────────────────────────────────────────────
  setFieldValues(project, 6, "act.deployment-profile.v1", {
    deployment_mode: "local_only",
    local_config: {
      slm_runtime: "onnx",
      resource_limits: { max_memory_mb: 2048, max_cpu_percent: 50 },
    },
    rollback_strategy: "automatic",
    activation_gate: { human_approval_required: true, pre_deploy_checks: ["all_tests_pass", "policy_compliance", "drift_baseline_established"] },
  });

  // ── T6: Runtime Integrity Profile ──────────────────────────────────────
  setFieldValues(project, 6, "act.runtime-integrity-profile.v1", {
    telemetry: {
      events: ["query_received", "intent_classified", "routing_decision", "escalation_triggered", "response_generated", "error_occurred"],
      sampling_rate: 1.0,
    },
    drift_detection: {
      enabled: true,
      monitored_dimensions: ["routing_accuracy", "escalation_rate", "slm_latency", "llm_latency", "error_rate", "ESCALATION_CONTROL", "SENSITIVITY_GUARD"],
      thresholds: { routing_accuracy: 0.95, escalation_rate: 0.35, slm_latency: 200, llm_latency: 5000, error_rate: 0.05 },
      check_interval_seconds: 300,
    },
    integrity_actions: {
      on_drift: "alert",
      on_policy_violation: "quarantine",
      revalidation_trigger_on: ["drift_detected", "threshold_exceeded"],
      quarantine_on: ["policy_violation", "critical_test_failure"],
    },
  });

  return project;
}
