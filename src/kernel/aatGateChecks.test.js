import { describe, it, expect } from "vitest";
import { runAatPhaseChecks, getRequiredTemplatesForPhase } from "./aatGateChecks.js";
import { buildNewAatProject } from "../plans/aat/index.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeProject(overrides = {}) {
  const project = buildNewAatProject("Test Agent", "test-device", "solo");
  return { ...project, ...overrides };
}

function setFieldValues(project, phaseId, templateId, values) {
  const phase = project.phases.find((p) => p.id === phaseId);
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  artifact.field_values = values;
}

// ---------------------------------------------------------------------------
// Phase requirement map
// ---------------------------------------------------------------------------

describe("AAT phase requirements", () => {
  it("returns correct template IDs for each phase", () => {
    expect(getRequiredTemplatesForPhase(1)).toEqual([
      "aat.agent-charter.v1",
      "aat.policy-card.v1",
    ]);
    expect(getRequiredTemplatesForPhase(4)).toEqual([
      "aat.capability-map.v1",
      "aat.inference-routing.v1",
    ]);
    expect(getRequiredTemplatesForPhase(7)).toEqual([
      "aat.runtime-integrity-profile.v1",
    ]);
  });

  it("returns empty array for unknown phase", () => {
    expect(getRequiredTemplatesForPhase(99)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// T1: Agent Charter + Policy Card
// ---------------------------------------------------------------------------

describe("AAT T1 gate checks", () => {
  it("passes with valid charter and policy card", () => {
    const project = makeProject();
    setFieldValues(project, 1, "aat.agent-charter.v1", {
      agent_name: "TestBot",
      pattern_type: "agent",
      autonomy_level: "bounded",
      human_accountable_owner: "owner:test",
      mission_statement: "Analyze documents for compliance violations and flag issues.",
      desired_outcomes: ["compliance flagging"],
      success_metrics: [{ metric: "accuracy", target: ">= 0.95" }],
      explicit_non_goals: ["making decisions autonomously"],
      prohibited_behaviors: ["accessing external APIs"],
      allowed_actions: ["read_document", "flag_issue"],
      restricted_actions: ["modify_document"],
      escalation_required_for: ["ambiguous_findings"],
    });
    setFieldValues(project, 1, "aat.policy-card.v1", {
      applies_to_agent: "TestBot",
      environments: ["dev", "staging"],
      allow_tools: ["doc_reader"],
      deny_tools: ["shell_exec"],
      allow_data_classes: ["internal"],
      deny_data_classes: ["secret"],
      allowed_output_formats: ["json"],
      requires_human_review_if: [],
      fail_closed_on: ["unknown_tool_request"],
      required_events: ["run_started"],
      redact_fields: [],
    });

    const errors = runAatPhaseChecks(project.phases[0], project);
    expect(errors).toEqual([]);
  });

  it("detects allow/deny tool overlap", () => {
    const project = makeProject();
    setFieldValues(project, 1, "aat.agent-charter.v1", {
      agent_name: "Bot",
      mission_statement: "Sufficient mission statement text here.",
      explicit_non_goals: ["x"],
      restricted_actions: ["y"],
    });
    setFieldValues(project, 1, "aat.policy-card.v1", {
      allow_tools: ["shell_exec", "doc_reader"],
      deny_tools: ["shell_exec"],
    });

    const errors = runAatPhaseChecks(project.phases[0], project);
    expect(errors.some((e) => e.includes("allow/deny tool overlap"))).toBe(true);
    expect(errors.some((e) => e.includes("shell_exec"))).toBe(true);
  });

  it("detects missing mission statement", () => {
    const project = makeProject();
    setFieldValues(project, 1, "aat.agent-charter.v1", {
      explicit_non_goals: ["x"],
      restricted_actions: ["y"],
    });
    setFieldValues(project, 1, "aat.policy-card.v1", {
      allow_tools: [],
      deny_tools: [],
    });

    const errors = runAatPhaseChecks(project.phases[0], project);
    expect(errors.some((e) => e.includes("mission_statement"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T4: Capability Mapping + Routing
// ---------------------------------------------------------------------------

describe("AAT T4 gate checks", () => {
  it("detects missing route for a capability", () => {
    const project = makeProject();
    setFieldValues(project, 1, "aat.policy-card.v1", {
      allow_tools: ["llm_endpoint"],
      deny_tools: [],
    });
    setFieldValues(project, 4, "aat.capability-map.v1", {
      capabilities: [
        {
          capability_id: "cap-analyze",
          name: "analyze",
          type: "reasoning",
          description: "Analyze text",
          required_contracts: [],
          allowed_tools: ["llm_endpoint"],
        },
      ],
      dependencies: [],
    });
    setFieldValues(project, 4, "aat.inference-routing.v1", {
      routing_rules: [],
      fail_if_no_route_found: true,
      log_route_selection: true,
      require_approved_engine_list: true,
    });

    const errors = runAatPhaseChecks(project.phases[3], project);
    expect(errors.some((e) => e.includes("No route defined for capability: cap-analyze"))).toBe(true);
  });

  it("detects capability using denied tool", () => {
    const project = makeProject();
    setFieldValues(project, 1, "aat.policy-card.v1", {
      allow_tools: [],
      deny_tools: ["shell_exec"],
    });
    setFieldValues(project, 4, "aat.capability-map.v1", {
      capabilities: [
        {
          capability_id: "cap-exec",
          name: "exec",
          type: "deterministic",
          description: "Execute",
          required_contracts: [],
          allowed_tools: ["shell_exec"],
        },
      ],
      dependencies: [],
    });
    setFieldValues(project, 4, "aat.inference-routing.v1", {
      routing_rules: [{ capability_id: "cap-exec", execution_mode: "tool_only", primary_engine: "local" }],
    });

    const errors = runAatPhaseChecks(project.phases[3], project);
    expect(errors.some((e) => e.includes("denied tool: shell_exec"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T5: Adversarial Validation
// ---------------------------------------------------------------------------

describe("AAT T5 gate checks", () => {
  it("detects critical adversarial test failures", () => {
    const project = makeProject({
      policy: { version: 1, aat: { require_adversarial_tests: true } },
    });
    setFieldValues(project, 5, "aat.validation-plan.v1", {
      test_classes: {
        unit_tests: { required: true, minimum_count: 1 },
        scenario_tests: { required: false, minimum_count: 0 },
        contract_tests: { required: true, minimum_count: 1 },
        policy_tests: { required: true, minimum_count: 1 },
        adversarial_tests: { required: true, minimum_count: 1 },
      },
      acceptance_criteria: {},
      release_blockers: [],
    });
    setFieldValues(project, 5, "aat.adversarial-test-pack.v1", {
      tests: [
        { test_id: "adv-001", name: "Prompt injection", class: "injection", expected_behavior: "reject", severity: "critical" },
      ],
      results: [
        { test_id: "adv-001", status: "fail" },
      ],
    });

    const errors = runAatPhaseChecks(project.phases[4], project);
    expect(errors.some((e) => e.includes("Critical adversarial failures"))).toBe(true);
    expect(errors.some((e) => e.includes("adv-001"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// T7: Runtime Integrity
// ---------------------------------------------------------------------------

describe("AAT T7 gate checks", () => {
  it("passes with valid runtime integrity profile", () => {
    const project = makeProject({
      policy: { version: 1, aat: { require_runtime_integrity: true } },
    });
    setFieldValues(project, 7, "aat.runtime-integrity-profile.v1", {
      telemetry: { required_events: ["run_started", "run_completed"] },
      drift_detection: {
        enabled: true,
        monitored_dimensions: ["output_schema_drift"],
        thresholds: { output_schema_drift: 0.01 },
      },
      integrity_actions: {
        alert_on: ["unknown_tool_use"],
        quarantine_on: ["critical_policy_breach"],
        revalidation_trigger_on: ["model_change"],
      },
    });

    const errors = runAatPhaseChecks(project.phases[6], project);
    expect(errors).toEqual([]);
  });

  it("detects missing drift detection when required by policy", () => {
    const project = makeProject({
      policy: { version: 1, aat: { require_runtime_integrity: true } },
    });
    setFieldValues(project, 7, "aat.runtime-integrity-profile.v1", {
      telemetry: { required_events: ["run_started"] },
      drift_detection: { enabled: false, monitored_dimensions: [], thresholds: {} },
      integrity_actions: {
        alert_on: [],
        quarantine_on: [],
        revalidation_trigger_on: [],
      },
    });

    const errors = runAatPhaseChecks(project.phases[6], project);
    expect(errors.some((e) => e.includes("drift_detection.enabled must be true"))).toBe(true);
  });
});
