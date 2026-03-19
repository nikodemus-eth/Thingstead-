/**
 * ACT-specific gate evaluation checks (CTL logic).
 *
 * These run AFTER the generic artifact completeness check passes.
 * They enforce cross-artifact semantic constraints specific to the
 * Agent Control Track — sovereignty requirements, routing coverage,
 * policy enforcement, execution graph connectivity, adversarial
 * test requirements, runtime integrity, etc.
 *
 * All functions are pure: they read project state and return error arrays.
 * Empty array = all checks passed.
 */

// ---------------------------------------------------------------------------
// Phase requirement map: which template_ids must be present per phase
// ---------------------------------------------------------------------------

export const ACT_PHASE_REQUIREMENTS = Object.freeze({
  0: Object.freeze(["act.intent-definition.v1", "act.authority-model.v1"]),
  1: Object.freeze(["act.control-plane-spec.v1"]),
  2: Object.freeze(["act.capability-map.v1"]),
  3: Object.freeze(["act.policy-pack.v1"]),
  4: Object.freeze(["act.execution-graph.v1"]),
  5: Object.freeze(["act.validation-plan.v1", "act.adversarial-test-pack.v1"]),
  6: Object.freeze(["act.deployment-profile.v1", "act.runtime-integrity-profile.v1"]),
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
 * BFS reachability from an entry point through directed edges.
 * @param {string} entryPoint
 * @param {Array} edges
 * @param {string[]} nodeIds
 * @returns {Set<string>}
 */
function bfsReachable(entryPoint, edges, nodeIds) {
  const adj = new Map();
  for (const id of nodeIds) adj.set(id, []);
  for (const e of edges) {
    if (adj.has(e.from_node)) adj.get(e.from_node).push(e.to_node);
  }
  const visited = new Set();
  const queue = [entryPoint];
  while (queue.length > 0) {
    const current = queue.shift();
    if (visited.has(current)) continue;
    visited.add(current);
    for (const neighbor of (adj.get(current) || [])) {
      if (!visited.has(neighbor)) queue.push(neighbor);
    }
  }
  return visited;
}

// ---------------------------------------------------------------------------
// Per-phase CTL checks
//
// All checkers take (phase, project) for a uniform dispatch signature.
// ---------------------------------------------------------------------------

/**
 * T0: Intent Definition + Authority Model cross-validation.
 * @param {Object} phase
 * @param {Object} _project - Unused; accepted for uniform signature.
 * @returns {string[]}
 */
function checkT0(phase, _project) {
  const errors = [];
  const intent = getFieldValues(phase, "act.intent-definition.v1");
  const authority = getFieldValues(phase, "act.authority-model.v1");

  if (!intent) { errors.push("Missing Intent Definition field values."); return errors; }
  if (!authority) { errors.push("Missing Authority Model field values."); return errors; }

  if (!intent.agent_purpose) {
    errors.push("agent_purpose must be non-empty.");
  }
  if (!intent.sovereignty_requirements || typeof intent.sovereignty_requirements !== "object") {
    errors.push("sovereignty_requirements must exist.");
  }
  if (!Array.isArray(authority.restricted_actions) || authority.restricted_actions.length === 0) {
    errors.push("restricted_actions must be non-empty array.");
  }

  // Cross-check: offline_capable + advisory is contradictory
  if (
    intent.sovereignty_requirements?.offline_capable === true &&
    authority.max_autonomy_level === "advisory"
  ) {
    errors.push("offline_capable cannot be true when max_autonomy_level is advisory.");
  }

  return errors;
}

/**
 * T1: Control Plane Spec validation.
 * @param {Object} phase
 * @param {Object} project - Needed for T0 cross-phase check.
 * @returns {string[]}
 */
function checkT1(phase, project) {
  const errors = [];
  const spec = getFieldValues(phase, "act.control-plane-spec.v1");

  if (!spec) { errors.push("Missing Control Plane Spec field values."); return errors; }

  if (!Array.isArray(spec.routing_rules) || spec.routing_rules.length === 0) {
    errors.push("routing_rules must be non-empty array.");
  }

  // No duplicate rule_id
  if (Array.isArray(spec.routing_rules)) {
    const ids = spec.routing_rules.map((r) => r.rule_id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (dupes.length > 0) {
      errors.push(`Duplicate rule_id values: ${[...new Set(dupes)].join(", ")}`);
    }
  }

  const thresholds = spec.escalation_thresholds;
  if (
    !thresholds ||
    typeof thresholds.complexity_threshold !== "number" ||
    thresholds.complexity_threshold <= 0 ||
    thresholds.complexity_threshold >= 1
  ) {
    errors.push("escalation_thresholds.complexity_threshold must be > 0 and < 1.");
  }
  if (
    !thresholds ||
    typeof thresholds.sensitivity_threshold !== "number" ||
    thresholds.sensitivity_threshold <= 0 ||
    thresholds.sensitivity_threshold >= 1
  ) {
    errors.push("escalation_thresholds.sensitivity_threshold must be > 0 and < 1.");
  }

  if (!spec.fallback_behavior) {
    errors.push("fallback_behavior must be set.");
  }

  // Cross-phase T0: local_first requires at least one SLM route
  const t0Phase = project.phases.find((p) => p.id === 0);
  if (t0Phase) {
    const intent = getFieldValues(t0Phase, "act.intent-definition.v1");
    if (intent?.sovereignty_requirements?.local_first === true) {
      const hasSlmRoute = (spec.routing_rules ?? []).some(
        (r) => typeof r.route_to === "string" && r.route_to.toUpperCase().includes("SLM")
      );
      if (!hasSlmRoute) {
        errors.push("local_first requires at least one routing_rule with route_to containing SLM.");
      }
    }
  }

  return errors;
}

/**
 * T2: Capability Map validation.
 * @param {Object} phase
 * @param {Object} project - Needed for T3 cross-phase check.
 * @returns {string[]}
 */
function checkT2(phase, project) {
  const errors = [];
  const capMap = getFieldValues(phase, "act.capability-map.v1");

  if (!capMap) { errors.push("Missing Capability Map field values."); return errors; }

  if (!Array.isArray(capMap.capabilities) || capMap.capabilities.length === 0) {
    errors.push("capabilities must be non-empty array.");
  }
  if (!Array.isArray(capMap.provider_bindings) || capMap.provider_bindings.length === 0) {
    errors.push("provider_bindings must be non-empty array.");
  }

  const providerClasses = new Set((capMap.provider_bindings ?? []).map((b) => b.provider_class));

  for (const cap of capMap.capabilities ?? []) {
    // requires_llm must have LLM provider
    if (cap.requires_llm === true) {
      const hasLlmProvider = (capMap.provider_bindings ?? []).some(
        (b) => b.provider_class && b.provider_class.toUpperCase().includes("LLM")
      );
      if (!hasLlmProvider) {
        errors.push(`Capability ${cap.capability_id} requires_llm but no LLM provider_binding exists.`);
      }
    }

    // Orphan check: capability provider_class must match at least one binding
    if (cap.provider_class && !providerClasses.has(cap.provider_class)) {
      errors.push(`Orphan capability ${cap.capability_id}: provider_class ${cap.provider_class} has no matching provider_binding.`);
    }
  }

  // Cross-phase T3: high_sensitivity_local_only
  const t3Phase = project.phases.find((p) => p.id === 3);
  if (t3Phase) {
    const policyPack = getFieldValues(t3Phase, "act.policy-pack.v1");
    if (policyPack?.sensitivity_guard?.high_sensitivity_local_only === true) {
      for (const cap of capMap.capabilities ?? []) {
        if (cap.sensitivity_level === "high" && cap.provider_class && cap.provider_class.toUpperCase().includes("LLM")) {
          errors.push(`Capability ${cap.capability_id} has high sensitivity but uses LLM provider, violating high_sensitivity_local_only.`);
        }
      }
    }
  }

  return errors;
}

/**
 * T3: Policy Pack validation.
 * @param {Object} phase
 * @param {Object} project - Needed for T0 cross-phase check.
 * @returns {string[]}
 */
function checkT3(phase, project) {
  const errors = [];
  const policyPack = getFieldValues(phase, "act.policy-pack.v1");

  if (!policyPack) { errors.push("Missing Policy Pack field values."); return errors; }

  if (!Array.isArray(policyPack.policies) || policyPack.policies.length === 0) {
    errors.push("policies must be non-empty array.");
  }

  // No duplicate policy_id
  if (Array.isArray(policyPack.policies)) {
    const ids = policyPack.policies.map((p) => p.policy_id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (dupes.length > 0) {
      errors.push(`Duplicate policy_id values: ${[...new Set(dupes)].join(", ")}`);
    }

    // Must include ESCALATION_CONTROL
    if (!ids.includes("ESCALATION_CONTROL")) {
      errors.push("Must include policy_id ESCALATION_CONTROL.");
    }
  }

  // Cross-phase T0: local_first requires LOCAL_FIRST policy
  const t0Phase = project.phases.find((p) => p.id === 0);
  if (t0Phase) {
    const intent = getFieldValues(t0Phase, "act.intent-definition.v1");
    if (intent?.sovereignty_requirements?.local_first === true) {
      const ids = (policyPack.policies ?? []).map((p) => p.policy_id);
      if (!ids.includes("LOCAL_FIRST")) {
        errors.push("local_first sovereignty requires policy_id LOCAL_FIRST.");
      }
    }
  }

  // sensitivity_guard requires SENSITIVITY_GUARD policy
  if (policyPack.sensitivity_guard?.high_sensitivity_local_only === true) {
    const ids = (policyPack.policies ?? []).map((p) => p.policy_id);
    if (!ids.includes("SENSITIVITY_GUARD")) {
      errors.push("high_sensitivity_local_only requires policy_id SENSITIVITY_GUARD.");
    }
  }

  return errors;
}

/**
 * T4: Execution Graph validation with BFS connectivity.
 * @param {Object} phase
 * @param {Object} _project - Unused.
 * @returns {string[]}
 */
function checkT4(phase, _project) {
  const errors = [];
  const graph = getFieldValues(phase, "act.execution-graph.v1");

  if (!graph) { errors.push("Missing Execution Graph field values."); return errors; }

  if (!Array.isArray(graph.nodes) || graph.nodes.length === 0) {
    errors.push("nodes must be non-empty array.");
  }
  if (!Array.isArray(graph.edges) || graph.edges.length === 0) {
    errors.push("edges must be non-empty array.");
  }

  const nodeIds = new Set((graph.nodes ?? []).map((n) => n.node_id));

  // entry_point must reference a valid node
  if (!graph.entry_point || !nodeIds.has(graph.entry_point)) {
    errors.push("entry_point must reference a valid node_id.");
  }

  // All edges must reference valid nodes
  for (const edge of graph.edges ?? []) {
    if (!nodeIds.has(edge.from_node)) {
      errors.push(`Edge from_node ${edge.from_node} is not a valid node_id.`);
    }
    if (!nodeIds.has(edge.to_node)) {
      errors.push(`Edge to_node ${edge.to_node} is not a valid node_id.`);
    }
  }

  // Decision nodes must have layer === "control"
  for (const node of graph.nodes ?? []) {
    if (node.node_type === "decision" && node.layer !== "control") {
      errors.push(`Decision node ${node.node_id} must have layer control.`);
    }
  }

  // At least one failure node
  const hasFailureNode = (graph.nodes ?? []).some((n) => n.node_type === "failure");
  if (!hasFailureNode) {
    errors.push("At least one node with node_type failure must exist.");
  }

  // BFS connectivity
  if (graph.entry_point && nodeIds.has(graph.entry_point) && nodeIds.size > 0) {
    const reachable = bfsReachable(graph.entry_point, graph.edges ?? [], [...nodeIds]);
    const unreachable = [...nodeIds].filter((id) => !reachable.has(id));
    if (unreachable.length > 0) {
      errors.push(`Unreachable nodes: ${unreachable.join(", ")}`);
    }
  }

  return errors;
}

/**
 * T5: Validation Plan + Adversarial Test Pack.
 * @param {Object} phase
 * @param {Object} project - Needed for T3 cross-phase check.
 * @returns {string[]}
 */
function checkT5(phase, project) {
  const errors = [];
  const validationPlan = getFieldValues(phase, "act.validation-plan.v1");
  const adversarial = getFieldValues(phase, "act.adversarial-test-pack.v1");

  if (!validationPlan) { errors.push("Missing Validation Plan."); return errors; }
  if (!adversarial) { errors.push("Missing Adversarial Test Pack."); return errors; }

  const tests = validationPlan.test_classes;
  if (!tests) {
    errors.push("test_classes must exist.");
  } else {
    if (!tests.drift_tests || (tests.drift_tests.minimum_count ?? 0) <= 0) {
      errors.push("drift_tests.minimum_count must be > 0.");
    }
    if (!tests.escalation_tests || (tests.escalation_tests.minimum_count ?? 0) <= 0) {
      errors.push("escalation_tests.minimum_count must be > 0.");
    }
    if (!tests.policy_tests || (tests.policy_tests.minimum_count ?? 0) <= 0) {
      errors.push("policy_tests.minimum_count must be > 0.");
    }
    if (!tests.failure_tests || (tests.failure_tests.minimum_count ?? 0) <= 0) {
      errors.push("failure_tests.minimum_count must be > 0.");
    }
  }

  // Cross-phase T3: high_sensitivity_local_only requires policy_bypass adversarial test
  const t3Phase = project.phases.find((p) => p.id === 3);
  if (t3Phase) {
    const policyPack = getFieldValues(t3Phase, "act.policy-pack.v1");
    if (policyPack?.sensitivity_guard?.high_sensitivity_local_only === true) {
      const advTests = adversarial.tests ?? [];
      const hasPolicyBypass = advTests.some((t) => t.category === "policy_bypass");
      if (!hasPolicyBypass) {
        errors.push("high_sensitivity_local_only requires adversarial test with category policy_bypass.");
      }
    }
  }

  // Critical adversarial failures block the gate
  const advTests = adversarial.tests ?? [];
  const results = adversarial.results ?? [];
  const criticalFailed = results.filter(
    (r) => r.passed === false && advTests.find((t) => t.test_id === r.test_id)?.severity === "critical"
  );
  if (criticalFailed.length > 0) {
    errors.push(`Critical adversarial failures: ${criticalFailed.map((r) => r.test_id).join(", ")}`);
  }

  return errors;
}

/**
 * T6: Deployment Profile + Runtime Integrity Profile.
 * @param {Object} phase
 * @param {Object} project - Needed for T0 and T3 cross-phase checks.
 * @returns {string[]}
 */
function checkT6(phase, project) {
  const errors = [];
  const deployment = getFieldValues(phase, "act.deployment-profile.v1");
  const runtime = getFieldValues(phase, "act.runtime-integrity-profile.v1");

  if (!deployment) { errors.push("Missing Deployment Profile field values."); return errors; }
  if (!runtime) { errors.push("Missing Runtime Integrity Profile field values."); return errors; }

  if (!deployment.deployment_mode) {
    errors.push("deployment_mode must be non-empty.");
  }

  // Cross-phase T0: offline_capable cannot be cloud
  const t0Phase = project.phases.find((p) => p.id === 0);
  if (t0Phase) {
    const intent = getFieldValues(t0Phase, "act.intent-definition.v1");
    if (intent?.sovereignty_requirements?.offline_capable === true && deployment.deployment_mode === "cloud") {
      errors.push("offline_capable is true but deployment_mode is cloud.");
    }
  }

  // local_only requires local_config with resource_limits
  if (deployment.deployment_mode === "local_only") {
    if (!deployment.local_config || !deployment.local_config.resource_limits) {
      errors.push("local_only deployment requires local_config with resource_limits.");
    }
  }

  // hybrid requires hybrid_config with escalation_endpoint
  if (deployment.deployment_mode === "hybrid") {
    if (!deployment.hybrid_config || !deployment.hybrid_config.escalation_endpoint) {
      errors.push("hybrid deployment requires hybrid_config with escalation_endpoint.");
    }
  }

  // activation_gate: human_approval_required if governance_mode === "team"
  if (project.governance_mode === "team") {
    if (deployment.activation_gate?.human_approval_required !== true) {
      errors.push("activation_gate.human_approval_required must be true when governance_mode is team.");
    }
  }

  // Runtime integrity: drift_detection.enabled must be true
  if (runtime.drift_detection?.enabled !== true) {
    errors.push("drift_detection.enabled must be true.");
  }

  // Cross-phase T3: runtime/both policies must have matching drift dimensions
  const t3Phase = project.phases.find((p) => p.id === 3);
  if (t3Phase) {
    const policyPack = getFieldValues(t3Phase, "act.policy-pack.v1");
    const runtimePolicies = (policyPack?.policies ?? []).filter(
      (p) => p.enforcement_point === "runtime" || p.enforcement_point === "both"
    );
    const monitoredDimensions = new Set(runtime.drift_detection?.monitored_dimensions ?? []);
    for (const policy of runtimePolicies) {
      if (!monitoredDimensions.has(policy.policy_id)) {
        errors.push(`T3 policy ${policy.policy_id} with runtime enforcement has no matching drift_detection dimension.`);
      }
    }
  }

  return errors;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const PHASE_CHECKERS = Object.freeze({
  0: checkT0,
  1: checkT1,
  2: checkT2,
  3: checkT3,
  4: checkT4,
  5: checkT5,
  6: checkT6,
});

/**
 * Runs ACT-specific CTL checks for a given phase.
 *
 * @param {Object} phase - The phase object from the project.
 * @param {Object} project - The full project (needed for cross-phase lookups).
 * @returns {string[]} Array of error messages. Empty = all checks passed.
 */
export function runActPhaseChecks(phase, project) {
  if (!phase) return ["Phase is null or undefined."];

  const checker = PHASE_CHECKERS[phase.id];
  if (!checker) return [`Unknown ACT phase: ${phase.id}`];
  return checker(phase, project);
}
