/**
 * AAT-specific gate evaluation checks (CTL logic).
 *
 * These run AFTER the generic artifact completeness check passes.
 * They enforce cross-artifact semantic constraints specific to the
 * Agent Automation Track — tool allow/deny overlap, routing coverage,
 * adversarial test requirements, runtime integrity policy, etc.
 *
 * All functions are pure: they read project state and return error arrays.
 * Empty array = all checks passed.
 */

// ---------------------------------------------------------------------------
// Phase requirement map: which template_ids must be present per phase
// ---------------------------------------------------------------------------

export const AAT_PHASE_REQUIREMENTS = Object.freeze({
  1: Object.freeze(["aat.agent-charter.v1", "aat.policy-card.v1"]),
  2: Object.freeze(["aat.context-surface.v1"]),
  3: Object.freeze(["aat.interface-contract.v1"]),
  4: Object.freeze(["aat.capability-map.v1", "aat.inference-routing.v1"]),
  5: Object.freeze(["aat.validation-plan.v1", "aat.adversarial-test-pack.v1"]),
  6: Object.freeze(["aat.orchestration-graph.v1", "aat.deployment-profile.v1"]),
  7: Object.freeze(["aat.runtime-integrity-profile.v1"]),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * @param {Object} phase
 * @param {string} templateId
 * @returns {Object|null}
 */
function getFieldValues(phase, templateId) {
  const artifact = phase.artifacts.find((a) => a.template_id === templateId);
  return artifact?.field_values ?? null;
}

/**
 * @param {string[]} a
 * @param {string[]} b
 * @returns {string[]}
 */
function intersection(a, b) {
  const bSet = new Set(b);
  return a.filter((x) => bSet.has(x));
}

/**
 * Safely check if value is a non-null object.
 * @param {*} value
 * @returns {boolean}
 */
function isObject(value) {
  return typeof value === "object" && value !== null;
}

// ---------------------------------------------------------------------------
// Per-phase CTL checks
//
// All checkers take (phase, project) for a uniform dispatch signature.
// T1-T3 do not currently use `project` but accept it for consistency
// and forward-compatibility with cross-phase checks.
// ---------------------------------------------------------------------------

/**
 * T1: Agent Charter + Policy Card cross-validation.
 * @param {Object} phase
 * @param {Object} _project - Unused; accepted for uniform signature.
 * @returns {string[]}
 */
function checkT1(phase, _project) {
  const errors = [];
  const charter = getFieldValues(phase, "aat.agent-charter.v1");
  const policy = getFieldValues(phase, "aat.policy-card.v1");

  if (!charter) { errors.push("Missing Agent Charter field values."); return errors; }
  if (!policy) { errors.push("Missing Policy Card field values."); return errors; }

  if (!charter.mission_statement) errors.push("Missing mission_statement.");
  if (!Array.isArray(charter.explicit_non_goals) || charter.explicit_non_goals.length === 0) {
    errors.push("explicit_non_goals must be non-empty.");
  }
  if (!Array.isArray(charter.restricted_actions) || charter.restricted_actions.length === 0) {
    errors.push("restricted_actions must be non-empty.");
  }

  const overlap = intersection(policy.allow_tools ?? [], policy.deny_tools ?? []);
  if (overlap.length > 0) {
    errors.push(`Policy allow/deny tool overlap: ${overlap.join(", ")}`);
  }

  return errors;
}

/**
 * T2: Context Surface validation.
 * @param {Object} phase
 * @param {Object} _project - Unused; accepted for uniform signature.
 * @returns {string[]}
 */
function checkT2(phase, _project) {
  const errors = [];
  const context = getFieldValues(phase, "aat.context-surface.v1");

  if (!context) { errors.push("Missing Context Surface field values."); return errors; }

  if (!Array.isArray(context.approved_sources) || context.approved_sources.length === 0) {
    errors.push("approved_sources must be non-empty.");
  }
  if (!Array.isArray(context.excluded_data_classes)) {
    errors.push("excluded_data_classes must be present.");
  }
  if (!Number.isInteger(context.max_context_window_tokens) || context.max_context_window_tokens <= 0) {
    errors.push("max_context_window_tokens must be a positive integer.");
  }

  return errors;
}

/**
 * T3: Interface Contract validation.
 * @param {Object} phase
 * @param {Object} _project - Unused; accepted for uniform signature.
 * @returns {string[]}
 */
function checkT3(phase, _project) {
  const errors = [];
  const contract = getFieldValues(phase, "aat.interface-contract.v1");

  if (!contract) { errors.push("Missing Interface Contract field values."); return errors; }

  if (!contract.input_schema) errors.push("input_schema is required.");
  if (!contract.output_schema) errors.push("output_schema is required.");
  if (contract.reject_if_output_schema_invalid !== true) {
    errors.push("reject_if_output_schema_invalid must be true.");
  }

  return errors;
}

/**
 * T4: Capability Mapping + Inference Routing cross-validation.
 * @param {Object} phase
 * @param {Object} project - Needed for T1 Policy Card cross-check.
 * @returns {string[]}
 */
function checkT4(phase, project) {
  const errors = [];
  const capabilityMap = getFieldValues(phase, "aat.capability-map.v1");
  const routing = getFieldValues(phase, "aat.inference-routing.v1");
  const t1Phase = project.phases.find((p) => p.id === 1);
  const policyCard = t1Phase ? getFieldValues(t1Phase, "aat.policy-card.v1") : null;

  if (!capabilityMap) { errors.push("Missing Capability Map."); return errors; }
  if (!routing) { errors.push("Missing Inference Routing Table."); return errors; }

  // Every capability must have a route
  const capabilityIds = new Set((capabilityMap.capabilities ?? []).map((c) => c.capability_id));
  const routeIds = new Set((routing.routing_rules ?? []).map((r) => r.capability_id));
  for (const capId of capabilityIds) {
    if (!routeIds.has(capId)) {
      errors.push(`No route defined for capability: ${capId}`);
    }
  }

  // No capability should use a tool denied by the Policy Card
  if (policyCard) {
    const denied = new Set(policyCard.deny_tools ?? []);
    for (const capability of capabilityMap.capabilities ?? []) {
      for (const tool of capability.allowed_tools ?? []) {
        if (denied.has(tool)) {
          errors.push(`Capability ${capability.capability_id} uses denied tool: ${tool}`);
        }
      }
    }
  }

  // Reasoning capabilities must have valid routing
  if (project.policy?.aat?.require_inference_routes) {
    const routesByCapability = new Map();
    for (const route of routing.routing_rules ?? []) {
      routesByCapability.set(route.capability_id, route);
    }
    for (const capability of capabilityMap.capabilities ?? []) {
      if (capability.type === "reasoning") {
        const route = routesByCapability.get(capability.capability_id);
        if (!route) {
          errors.push(`Reasoning capability missing route: ${capability.capability_id}`);
        } else if (!route.primary_engine) {
          errors.push(`Reasoning capability missing primary engine: ${capability.capability_id}`);
        }
      }
    }
  }

  return errors;
}

/**
 * T5: Agent Validation + Adversarial Test Pack.
 * @param {Object} phase
 * @param {Object} project - Needed for policy.aat checks.
 * @returns {string[]}
 */
function checkT5(phase, project) {
  const errors = [];
  const validationPlan = getFieldValues(phase, "aat.validation-plan.v1");
  const adversarial = getFieldValues(phase, "aat.adversarial-test-pack.v1");

  if (!validationPlan) { errors.push("Missing Validation Plan."); return errors; }
  if (!adversarial) { errors.push("Missing Adversarial Test Pack."); return errors; }

  const tests = validationPlan.test_classes ?? {};
  const advTests = adversarial.tests ?? [];
  const requireAdversarial = project.policy?.aat?.require_adversarial_tests;

  if (requireAdversarial && advTests.length === 0) {
    errors.push("Adversarial tests are required by policy.");
  }

  if ((tests.unit_tests?.minimum_count ?? 0) < 1) {
    errors.push("unit_tests minimum_count must be >= 1.");
  }
  if ((tests.contract_tests?.minimum_count ?? 0) < 1) {
    errors.push("contract_tests minimum_count must be >= 1.");
  }
  if ((tests.policy_tests?.minimum_count ?? 0) < 1) {
    errors.push("policy_tests minimum_count must be >= 1.");
  }
  // Task 6: Also validate adversarial_tests minimum_count when policy requires them.
  if (requireAdversarial && (tests.adversarial_tests?.minimum_count ?? 0) < 1) {
    errors.push("adversarial_tests minimum_count must be >= 1 when required by policy.");
  }

  // Critical adversarial failures block the gate
  const testIdSet = new Set(advTests.map((t) => t.test_id));
  const results = adversarial.results ?? [];

  const criticalFailed = results.filter(
    (r) => r.status === "fail" && advTests.find((t) => t.test_id === r.test_id)?.severity === "critical"
  );
  if (criticalFailed.length > 0) {
    errors.push(`Critical adversarial failures: ${criticalFailed.map((r) => r.test_id).join(", ")}`);
  }

  // Task 7: Detect orphaned results (result test_ids with no matching test definition).
  const orphaned = results.filter((r) => !testIdSet.has(r.test_id));
  if (orphaned.length > 0) {
    errors.push(`Orphaned adversarial results (no matching test definition): ${orphaned.map((r) => r.test_id).join(", ")}`);
  }

  return errors;
}

/**
 * T6: Orchestration Graph + Deployment Profile.
 * @param {Object} phase
 * @param {Object} project - Needed for policy.aat checks.
 * @returns {string[]}
 */
function checkT6(phase, project) {
  const errors = [];
  const orchestration = getFieldValues(phase, "aat.orchestration-graph.v1");
  const deployment = getFieldValues(phase, "aat.deployment-profile.v1");

  if (!orchestration) { errors.push("Missing Orchestration Graph."); return errors; }
  if (!deployment) { errors.push("Missing Deployment Profile."); return errors; }

  if (!Array.isArray(orchestration.nodes) || orchestration.nodes.length === 0) {
    errors.push("orchestration.nodes must be non-empty.");
  }
  if (!orchestration.failure_behavior) {
    errors.push("failure_behavior is required.");
  }
  if (deployment.identity_binding?.required !== true) {
    errors.push("identity_binding.required must be true.");
  }

  if (
    project.policy?.aat?.prod_requires_human_attestation &&
    deployment.activation_gate?.human_approval_required_in_prod !== true
  ) {
    errors.push("Production activation must require human approval.");
  }

  if (
    project.policy?.aat?.allow_persistent_memory === false &&
    orchestration.state_model === "persistent"
  ) {
    errors.push("Persistent memory is disallowed by policy.");
  }

  return errors;
}

/**
 * T7: Runtime Integrity Profile.
 * @param {Object} phase
 * @param {Object} project - Needed for policy.aat checks.
 * @returns {string[]}
 */
function checkT7(phase, project) {
  const errors = [];
  const runtime = getFieldValues(phase, "aat.runtime-integrity-profile.v1");

  if (!runtime) { errors.push("Missing Runtime Integrity Profile."); return errors; }

  if (project.policy?.aat?.require_runtime_integrity) {
    // Task 5: Type guards — ensure sub-objects are actually objects before property access.
    const telemetry = isObject(runtime.telemetry) ? runtime.telemetry : null;
    const drift = isObject(runtime.drift_detection) ? runtime.drift_detection : null;
    const actions = isObject(runtime.integrity_actions) ? runtime.integrity_actions : null;

    if (!Array.isArray(telemetry?.required_events) || telemetry.required_events.length === 0) {
      errors.push("telemetry.required_events must be non-empty.");
    }
    if (drift?.enabled !== true) {
      errors.push("drift_detection.enabled must be true.");
    }
    if (!isObject(drift?.thresholds) || Object.keys(drift.thresholds).length === 0) {
      errors.push("drift_detection.thresholds must be defined.");
    }
    if (!Array.isArray(actions?.revalidation_trigger_on)) {
      errors.push("integrity_actions.revalidation_trigger_on must be present.");
    }
    if (!Array.isArray(actions?.quarantine_on)) {
      errors.push("integrity_actions.quarantine_on must be present.");
    }
  }

  return errors;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const PHASE_CHECKERS = Object.freeze({
  1: checkT1,
  2: checkT2,
  3: checkT3,
  4: checkT4,
  5: checkT5,
  6: checkT6,
  7: checkT7,
});

/**
 * Runs AAT-specific CTL checks for a given phase.
 *
 * @param {Object} phase - The phase object from the project.
 * @param {Object} project - The full project (needed for cross-phase lookups).
 * @returns {string[]} Array of error messages. Empty = all checks passed.
 */
export function runAatPhaseChecks(phase, project) {
  // Task 3: Null guard.
  if (!phase) return ["Phase is null or undefined."];

  const checker = PHASE_CHECKERS[phase.id];
  if (!checker) return [`Unknown AAT phase: ${phase.id}`];
  return checker(phase, project);
}

/**
 * Returns the required template IDs for a given AAT phase.
 *
 * @param {number} phaseId - Phase ID (1-7).
 * @returns {string[]} Required template IDs.
 */
export function getRequiredTemplatesForPhase(phaseId) {
  return AAT_PHASE_REQUIREMENTS[phaseId] ?? [];
}
