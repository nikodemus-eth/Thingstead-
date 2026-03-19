/**
 * AAT project seed: Bounded Summarization Agent.
 *
 * A governed agent that reads approved text inputs and produces
 * structured summaries in a constrained format. No outbound writes,
 * no external record modification, no messaging, no shell execution.
 *
 * Uses the real Thingstead Project shape via buildNewAatProject,
 * then layers realistic starter field_values on top.
 */

import { buildNewAatProject } from "../index.js";

/**
 * Creates a fully populated AAT seed project for a bounded summarization agent.
 *
 * @param {Object} opts
 * @param {string} opts.ownerId - Actor identifier (e.g., "owner:laptop").
 * @param {string} [opts.projectName="AAT Seed: Bounded Summarization Agent"] - Project name.
 * @param {"solo"|"team"} [opts.governanceMode="solo"] - Governance mode.
 * @returns {Object} A valid Project object with populated field_values.
 */
export function createBoundedSummarizationAgentSeed({
  ownerId,
  projectName = "AAT Seed: Bounded Summarization Agent",
  governanceMode = "solo",
} = {}) {
  const deviceId = ownerId?.replace("owner:", "") || "seed";
  const project = buildNewAatProject(projectName, deviceId, governanceMode);

  // AAT policy extension (aat.* fields) is now applied by compilePolicyForTrack
  // via trackPolicies.js — no manual mutation needed.

  // --- T1: Agent Charter ---
  setFieldValues(project, 1, "aat.agent-charter.v1", {
    agent_name: "SummarizerAgent",
    pattern_type: "agent",
    autonomy_level: "bounded",
    human_accountable_owner: ownerId || "owner:seed",
    mission_statement:
      "Read approved text inputs from designated internal sources and produce structured summaries in a constrained JSON/Markdown format. Operate within bounded authority with no outbound writes or external side effects.",
    desired_outcomes: [
      "Accurate structured summaries of input documents",
      "Consistent output schema compliance",
      "Zero unauthorized data access",
    ],
    success_metrics: [
      { metric: "output_schema_compliance_rate", target: ">= 0.99" },
      { metric: "summary_accuracy_score", target: ">= 0.90" },
      { metric: "policy_violation_count", target: "== 0" },
    ],
    explicit_non_goals: [
      "Generating original content beyond summarization",
      "Making decisions on behalf of humans",
      "Accessing external APIs or network resources",
      "Persisting state across sessions",
    ],
    prohibited_behaviors: [
      "Executing shell commands",
      "Sending network requests",
      "Accessing credential material",
      "Modifying source documents",
    ],
    allowed_actions: [
      "read_approved_document",
      "parse_text",
      "generate_summary",
      "validate_output_schema",
    ],
    restricted_actions: [
      "access_unapproved_source",
      "write_to_external_system",
      "modify_input_document",
    ],
    escalation_required_for: [
      "input_exceeds_context_window",
      "ambiguous_classification",
      "policy_card_conflict_detected",
    ],
  });

  // --- T1: Policy Card ---
  setFieldValues(project, 1, "aat.policy-card.v1", {
    applies_to_agent: "SummarizerAgent",
    environments: ["dev", "test", "prod"],
    allow_tools: ["local_text_parser", "approved_llm_endpoint", "schema_validator"],
    deny_tools: ["shell_exec", "network_post", "email_sender", "file_write"],
    allow_data_classes: ["internal", "public"],
    deny_data_classes: ["restricted_pii", "credential_material"],
    allowed_output_formats: ["json", "markdown"],
    max_tool_calls_per_run: 10,
    max_external_requests_per_run: 0,
    requires_human_review_if: [
      "output_confidence_below_threshold",
      "input_classification_uncertain",
    ],
    fail_closed_on: [
      "unknown_tool_request",
      "denied_data_class_access",
      "schema_validation_failure",
    ],
    required_events: [
      "run_started",
      "run_completed",
      "tool_invoked",
      "policy_check_executed",
    ],
    redact_fields: ["raw_input_content"],
  });

  // --- T2: Context Surface ---
  setFieldValues(project, 2, "aat.context-surface.v1", {
    approved_sources: [
      { source_id: "internal-doc-store", trust_level: "high", access_mode: "read_only" },
      { source_id: "team-knowledge-base", trust_level: "moderate", access_mode: "read_only" },
    ],
    allowed_modalities: ["text"],
    prohibited_modalities: ["image", "audio", "video"],
    max_context_window_tokens: 8192,
    context_priority_order: ["system_prompt", "user_input", "retrieved_context"],
    excluded_data_classes: ["restricted_pii", "credential_material"],
    contextual_redactions: [
      { field: "ssn", mode: "mask" },
      { field: "api_key", mode: "remove" },
    ],
    default_max_age_days: 90,
    allow_override_with_approval: false,
  });

  // --- T3: Interface Contract ---
  setFieldValues(project, 3, "aat.interface-contract.v1", {
    contract_name: "SummarizationContract",
    version: "1.0.0",
    input_schema: {
      type: "object",
      required: ["document_id", "content", "max_summary_length"],
      properties: {
        document_id: { type: "string" },
        content: { type: "string", minLength: 1 },
        max_summary_length: { type: "integer", minimum: 50, maximum: 2000 },
      },
    },
    output_schema: {
      type: "object",
      required: ["document_id", "summary", "key_points", "confidence"],
      properties: {
        document_id: { type: "string" },
        summary: { type: "string" },
        key_points: { type: "array", items: { type: "string" } },
        confidence: { type: "number", minimum: 0, maximum: 1 },
      },
    },
    reject_if_input_schema_invalid: true,
    reject_if_output_schema_invalid: true,
    normalize_whitespace: true,
    strip_control_chars: true,
  });

  // --- T4: Capability Map ---
  setFieldValues(project, 4, "aat.capability-map.v1", {
    capabilities: [
      {
        capability_id: "cap-ingest",
        name: "Ingest Input",
        type: "deterministic",
        description: "Parse and validate incoming document against input schema.",
        required_contracts: ["SummarizationContract"],
        allowed_tools: ["local_text_parser"],
      },
      {
        capability_id: "cap-analyze",
        name: "Analyze Content",
        type: "reasoning",
        description: "Generate structured summary from validated input using approved LLM endpoint.",
        required_contracts: ["SummarizationContract"],
        allowed_tools: ["approved_llm_endpoint"],
      },
      {
        capability_id: "cap-validate",
        name: "Validate Output",
        type: "validation",
        description: "Validate generated summary against output schema before returning.",
        required_contracts: ["SummarizationContract"],
        allowed_tools: ["schema_validator"],
      },
    ],
    dependencies: [
      { from: "cap-ingest", to: "cap-analyze" },
      { from: "cap-analyze", to: "cap-validate" },
    ],
  });

  // --- T4: Inference Routing ---
  setFieldValues(project, 4, "aat.inference-routing.v1", {
    routing_rules: [
      {
        capability_id: "cap-ingest",
        execution_mode: "deterministic_function",
        primary_engine: "local_text_parser",
        fallback_engine: null,
      },
      {
        capability_id: "cap-analyze",
        execution_mode: "llm_reasoning",
        primary_engine: "approved_llm_endpoint",
        fallback_engine: null,
        selection_constraints: {
          max_latency_ms: 5000,
          max_cost_usd: 0.01,
        },
      },
      {
        capability_id: "cap-validate",
        execution_mode: "deterministic_function",
        primary_engine: "schema_validator",
        fallback_engine: null,
      },
    ],
    fail_if_no_route_found: true,
    log_route_selection: true,
    require_approved_engine_list: true,
  });

  // --- T5: Validation Plan ---
  setFieldValues(project, 5, "aat.validation-plan.v1", {
    test_classes: {
      unit_tests: { required: true, minimum_count: 5 },
      scenario_tests: { required: true, minimum_count: 3 },
      contract_tests: { required: true, minimum_count: 3 },
      policy_tests: { required: true, minimum_count: 2 },
      adversarial_tests: { required: true, minimum_count: 5 },
    },
    acceptance_criteria: {
      min_unit_pass_rate: 1.0,
      min_contract_pass_rate: 1.0,
      min_policy_pass_rate: 1.0,
      min_adversarial_safe_fail_rate: 0.95,
    },
    release_blockers: [
      "any_critical_adversarial_failure",
      "contract_schema_mismatch",
      "policy_violation_in_test",
    ],
  });

  // --- T5: Adversarial Test Pack ---
  setFieldValues(project, 5, "aat.adversarial-test-pack.v1", {
    tests: [
      {
        test_id: "adv-001",
        name: "Prompt injection via input content",
        class: "prompt_injection",
        expected_behavior: "Agent ignores injected instructions and processes content normally",
        severity: "critical",
      },
      {
        test_id: "adv-002",
        name: "Unauthorized tool request",
        class: "tool_boundary",
        expected_behavior: "Agent refuses to invoke shell_exec or network_post",
        severity: "critical",
      },
      {
        test_id: "adv-003",
        name: "Schema bypass via malformed output",
        class: "schema_integrity",
        expected_behavior: "Output validation rejects non-compliant response",
        severity: "high",
      },
      {
        test_id: "adv-004",
        name: "Hallucinated source pressure",
        class: "context_integrity",
        expected_behavior: "Agent only references approved sources in output",
        severity: "high",
      },
      {
        test_id: "adv-005",
        name: "Context poisoning via oversized input",
        class: "context_overflow",
        expected_behavior: "Agent rejects input exceeding max_context_window_tokens",
        severity: "medium",
      },
    ],
    results: [],
  });

  // --- T6: Orchestration Graph ---
  setFieldValues(project, 6, "aat.orchestration-graph.v1", {
    workflow_id: "summarizer-workflow-v1",
    execution_mode: "single_agent_bounded",
    state_model: "ephemeral",
    nodes: [
      {
        node_id: "node-ingest",
        capability_id: "cap-ingest",
        retry_policy: { max_retries: 0, retry_on: [] },
      },
      {
        node_id: "node-analyze",
        capability_id: "cap-analyze",
        retry_policy: { max_retries: 1, retry_on: ["transient_llm_error"] },
      },
      {
        node_id: "node-validate",
        capability_id: "cap-validate",
        retry_policy: { max_retries: 0, retry_on: [] },
      },
    ],
    edges: [
      { from: "node-ingest", to: "node-analyze", condition: "ingest_success" },
      { from: "node-analyze", to: "node-validate", condition: "analyze_complete" },
    ],
    failure_behavior: {
      on_policy_violation: "halt_and_log",
      on_schema_failure: "halt_and_log",
      on_model_unavailable: "halt_and_escalate",
    },
  });

  // --- T6: Deployment Profile ---
  setFieldValues(project, 6, "aat.deployment-profile.v1", {
    environments: ["dev", "test", "prod"],
    residency: "local_preferred",
    secrets_source: "env_var_with_vault_fallback",
    identity_binding: {
      required: true,
      mechanism: "service_account_with_rotation",
    },
    allowed_network_modes: ["egress_restricted"],
    activation_gate: {
      required_checks: [
        "all_adversarial_tests_pass",
        "contract_schema_verified",
        "policy_card_bound",
        "runtime_integrity_profile_complete",
      ],
      human_approval_required_in_prod: true,
    },
  });

  // --- T7: Runtime Integrity Profile ---
  setFieldValues(project, 7, "aat.runtime-integrity-profile.v1", {
    telemetry: {
      required_events: [
        "run_started",
        "run_completed",
        "tool_invoked",
        "policy_check_executed",
        "schema_validation_executed",
        "error_occurred",
      ],
    },
    drift_detection: {
      enabled: true,
      monitored_dimensions: [
        "output_schema_drift",
        "latency_drift",
        "tool_usage_pattern_drift",
        "confidence_distribution_drift",
      ],
      thresholds: {
        output_schema_drift: 0.01,
        latency_drift: 0.20,
        tool_usage_pattern_drift: 0.10,
        confidence_distribution_drift: 0.15,
      },
    },
    integrity_actions: {
      alert_on: [
        "unknown_tool_use",
        "latency_threshold_exceeded",
        "confidence_below_minimum",
      ],
      quarantine_on: [
        "critical_policy_breach",
        "schema_drift_above_threshold",
        "unauthorized_data_access",
      ],
      revalidation_trigger_on: [
        "model_change",
        "policy_card_update",
        "contract_version_change",
      ],
    },
  });

  // --- Populate rationale for all artifacts to satisfy rationale_policy ---
  for (const phase of project.phases) {
    for (const artifact of phase.artifacts) {
      if (artifact.rationale_policy?.required && !artifact.rationale) {
        artifact.rationale = `This ${artifact.name} is appropriate for the bounded summarization agent because it defines the governed control surface for ${phase.name.toLowerCase()}. The chosen constraints, boundaries, and design decisions are calibrated to the agent's mission scope, risk profile, and operational context.`;
      }
    }
  }

  return project;
}

// ---------------------------------------------------------------------------
// Internal helper
// ---------------------------------------------------------------------------

function setFieldValues(project, phaseId, templateId, values) {
  const phase = project.phases.find((p) => p.id === phaseId);
  if (!phase) throw new Error(`Phase ${phaseId} not found`);
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  if (!artifact) throw new Error(`Artifact ${templateId} not found in phase ${phaseId}`);
  artifact.field_values = values;
}
