# Agent Control Track (ACT) Design Spec

**Date:** 2026-03-19
**Version:** 0.1 (MVP)
**Status:** Approved

## Overview

ACT introduces dual-layer cognition governance into Thingstead: a **control plane** (SLM) for deterministic routing and a **capability plane** (LLM) for high-capability synthesis. It is a Precision Excision of CPMAI, removing model-training phases while adding local-first execution, deterministic routing, and layer-separated gate enforcement.

ACT uses existing Thingstead primitives only: Project, Phase, Artifact, GovernancePolicy, GateProof, LedgerEntry, AuditEvent. No new storage models.

**Phase indexing:** ACT uses 0-indexed phase IDs (0–6 for T0–T6). This differs from AAT (1-indexed, 1–7) but matches the `Tx` naming convention where `T0` maps to `phase.id === 0`.

## Phases

| ID | Code | Name | Artifacts |
|----|------|------|-----------|
| 0 | T0 | Intent Definition | Intent Definition, Authority Model |
| 1 | T1 | Control Plane Design | Control Plane Spec |
| 2 | T2 | Capability Mapping | Capability Map |
| 3 | T3 | Policy & Governance Binding | Policy Pack |
| 4 | T4 | Execution Graph | Execution Graph |
| 5 | T5 | Validation | Validation Plan, Adversarial Test Pack |
| 6 | T6 | Deployment | Deployment Profile, Runtime Integrity Profile |

All **10** artifacts are core, gate-blocking. (10 unique template IDs across 7 phases.)

## Template Field Schemas

### T0 — Intent Definition

**`act.intent-definition.v1`**
- `agent_name` (string, required)
- `agent_purpose` (text, required)
- `control_boundary` (text, required) — what belongs to SLM vs LLM
- `success_metrics` (object_array) — `{ metric, target, measurement_method }`
- `sovereignty_requirements` (object) — `{ offline_capable: bool, local_first: bool, max_external_calls: int }`

**`act.authority-model.v1`**
- `allowed_actions` (string_array, required)
- `restricted_actions` (string_array, required)
- `escalation_conditions` (object_array) — `{ condition, action, justification }`
- `max_autonomy_level` (select: `"advisory"` | `"semi-autonomous"` | `"autonomous"`)

### T1 — Control Plane Design

**`act.control-plane-spec.v1`**
- `slm_provider` (string, required)
- `slm_constraints` (object) — `{ max_latency_ms, max_tokens, temperature }`
- `routing_rules` (object_array, required) — `{ rule_id, condition, route_to, priority }`
- `escalation_thresholds` (object) — `{ complexity_threshold: float, sensitivity_threshold: float }`
- `fallback_behavior` (select, required: `"retry"` | `"escalate"` | `"abort"` | `"degrade"`)

### T2 — Capability Mapping

**`act.capability-map.v1`**
- `capabilities` (object_array, required) — `{ capability_id, description, requires_llm: bool, sensitivity_level: select("low"|"medium"|"high"), provider_class }`
- `provider_bindings` (object_array, required) — `{ provider_id, provider_class, model_id, fallback_provider_id? }`
- `acds_routing` (object) — `{ default_provider, selection_logic, cost_optimization: bool }`

Orphan check: each `capability_id` must have a matching `provider_class` in `provider_bindings` where at least one binding's `provider_class` matches the capability's `provider_class`.

### T3 — Policy & Governance Binding

**`act.policy-pack.v1`**
- `policies` (object_array, required) — `{ policy_id: string, rule: text, enforcement_point: select("routing"|"runtime"|"both"), severity: select("block"|"warn"|"audit") }`
- `local_first_policy` (object) — `{ enabled: bool, exceptions: string_array }`
- `sensitivity_guard` (object) — `{ high_sensitivity_local_only: bool, data_classes_restricted: string_array }`
- `escalation_control` (object) — `{ require_justification: bool, log_all_escalations: bool }`

Required policy IDs (validated at gate):
- `LOCAL_FIRST` — required if T0 `sovereignty_requirements.local_first === true`
- `ESCALATION_CONTROL` — always required
- `SENSITIVITY_GUARD` — required if `sensitivity_guard.high_sensitivity_local_only === true`

### T4 — Execution Graph

**`act.execution-graph.v1`**
- `nodes` (object_array, required) — `{ node_id: string, node_type: select("decision"|"execution"|"failure"|"retry"), layer: select("control"|"capability"), description: text }`
- `edges` (object_array, required) — `{ from_node: string, to_node: string, condition?: text }`
- `entry_point` (string, required) — must reference a valid `node_id`
- `failure_paths` (object_array) — `{ trigger_node, failure_type, recovery_node, max_retries: int }`

Valid `node_type` values: `decision` (SLM routing choice), `execution` (task processing), `failure` (error handling), `retry` (recovery loop). Decision nodes **must** have `layer: "control"`.

### T5 — Validation

**`act.validation-plan.v1`**
- `test_classes` (object) — `{ drift_tests: { minimum_count: int }, escalation_tests: { minimum_count: int }, policy_tests: { minimum_count: int }, failure_tests: { minimum_count: int } }`
- `acceptance_criteria` (object_array) — `{ criterion, threshold, measurement }`

Required test class names: `drift_tests`, `escalation_tests`, `policy_tests`, `failure_tests`. Each must have `minimum_count > 0`.

**`act.adversarial-test-pack.v1`**
- `tests` (object_array, required) — `{ test_id, name, category: select("over_escalation"|"under_escalation"|"slm_drift"|"policy_bypass"|"provider_failure"), severity: select("critical"|"high"|"medium"), expected_behavior }`
- `results` (object_array) — `{ test_id, passed: bool, evidence, tested_at }`

### T6 — Deployment

**`act.deployment-profile.v1`**
- `deployment_mode` (select, required: `"local_only"` | `"hybrid"` | `"cloud"`)
- `local_config` (object) — `{ slm_runtime, resource_limits: { max_memory_mb, max_cpu_percent } }`
- `hybrid_config` (object) — `{ escalation_endpoint, auth_method, timeout_ms }`
- `rollback_strategy` (select: `"automatic"` | `"manual"` | `"canary"`)
- `activation_gate` (object) — `{ human_approval_required: bool, pre_deploy_checks: string_array }`

**`act.runtime-integrity-profile.v1`**
- `telemetry` (object) — `{ events: string_array, sampling_rate: float }`
- `drift_detection` (object) — `{ enabled: bool, monitored_dimensions: string_array, thresholds: key_value_map, check_interval_seconds: int }`
- `integrity_actions` (object) — `{ on_drift: select, on_policy_violation: select, revalidation_trigger_on: string_array, quarantine_on: string_array }`

## Rationale Policy

| Artifact | Mode | Min Length |
|----------|------|-----------|
| authority-model | strict | 50 |
| policy-pack | strict | 50 |
| validation-plan | strict | 50 |
| deployment-profile | strict | 50 |
| runtime-integrity-profile | strict | 50 |
| All others | basic | 30 |

## Gate Checks (CTL)

Gate checks live in `actGateChecks.js`, dispatched via `PHASE_CHECKERS` map keyed by 0-indexed phase ID. Signature: `(phase, project) => string[]`. All checkers receive the full `project` object for cross-phase lookups.

**Cross-phase lookup pattern:** `project.phases.find(p => p.id === targetPhaseId)` then extract artifact field_values. Same pattern as AAT's `checkT4` which looks up T1 policy card.

### T0 — Intent Definition
- `agent_purpose` non-empty
- `restricted_actions` non-empty
- `sovereignty_requirements` must exist
- If `offline_capable === true`, `max_autonomy_level` cannot be `"advisory"`

### T1 — Control Plane Design (cross-phase: reads T0)
- `routing_rules` non-empty, no duplicate `rule_id`
- `escalation_thresholds.complexity_threshold` in (0, 1) exclusive
- `escalation_thresholds.sensitivity_threshold` in (0, 1) exclusive
- `fallback_behavior` set
- If T0 `sovereignty_requirements.local_first === true`, at least one routing rule's `route_to` must reference SLM (not purely LLM routing)

### T2 — Capability Mapping (cross-phase: reads T3)
- Every capability with `requires_llm: true` must have a matching `provider_bindings` entry where `provider_class` contains `"LLM"`
- If T3 `sensitivity_guard.high_sensitivity_local_only === true`, capabilities with `sensitivity_level: "high"` must have `provider_class` that does NOT contain `"LLM"` (local only)
- At least one provider binding exists
- No orphan capabilities: each `capability_id`'s `provider_class` must match at least one `provider_bindings[].provider_class`

### T3 — Policy & Governance Binding (cross-phase: reads T0)
- `policies` non-empty, no duplicate `policy_id` (validated via `Set<policy_id>`)
- Must include policy with `policy_id === "LOCAL_FIRST"` if T0 `sovereignty_requirements.local_first === true`
- Must include policy with `policy_id === "ESCALATION_CONTROL"` (always required)
- If `sensitivity_guard.high_sensitivity_local_only === true`, must include `policy_id === "SENSITIVITY_GUARD"`

### T4 — Execution Graph (cross-phase: reads T2)
- `entry_point` references a valid `node_id` in `nodes`
- All `edges` `from_node` and `to_node` reference valid `node_id` values
- Every node with `node_type: "decision"` must have `layer: "control"` (decisions are SLM only)
- No node with `layer: "control"` may reference an LLM provider from T2's `provider_bindings`
- At least one node with `node_type: "failure"` must exist
- Graph connectivity: BFS from `entry_point` across edges must reach all nodes (orphan nodes = error)

### T5 — Validation (cross-phase: reads T3)
- All four `test_classes` (`drift_tests`, `escalation_tests`, `policy_tests`, `failure_tests`) must have `minimum_count > 0`
- If T3 `sensitivity_guard.high_sensitivity_local_only === true`, adversarial tests must include at least one test with `category: "policy_bypass"`
- Any adversarial test with `severity: "critical"` and `results[test_id].passed === false` blocks the gate

### T6 — Deployment (cross-phase: reads T0, T3)
- If T0 `sovereignty_requirements.offline_capable === true`, `deployment_mode` cannot be `"cloud"`
- If `deployment_mode === "local_only"`, `local_config` must exist with `resource_limits`
- If `deployment_mode === "hybrid"`, `hybrid_config` must exist with `escalation_endpoint`
- `activation_gate.human_approval_required` must be `true` if project `governance_mode === "team"`
- `drift_detection.enabled` must be `true`
- Every T3 policy with `enforcement_point === "runtime"` or `"both"` must have a matching dimension name in `drift_detection.monitored_dimensions`

## Track Policy

Added to `trackPolicies.js` as a new entry. Dispatch in `gateEvaluator.js` uses `project.plan?.id === "act"` (plan-id-based dispatch, not track constant, for flexibility):

```js
act: {
  pattern_type: "agent_control",
  require_authority_model: true,
  require_policy_pack: true,
  require_adversarial_tests: true,
  require_runtime_integrity: true,
  require_local_first_policy: true,
  prod_requires_human_attestation: true,
}
```

## Integration Points

### New Files
| File | Purpose |
|------|---------|
| `src/plans/act/definition.json` | Plan definition (7 phases, 0-indexed) |
| `src/data/act-template.json` | Template data: 10 artifacts with fields, rationale_policy |
| `src/plans/act/index.js` | `buildNewActProject(name, deviceId, governanceMode)` via `buildProjectFromTemplate` |
| `src/kernel/actGateChecks.js` | CTL semantic validation, `PHASE_CHECKERS` map keyed 0–6 |
| `src/plans/act/ui-definitions.js` | UI field rendering metadata (frozen map, same pattern as AAT) |
| `src/plans/act/seeds/local-first-routing-agent.seed.js` | Seed: uses `buildNewActProject` + layers field_values |
| `src/kernel/actGateChecks.test.js` | Happy-path: normal phase progression, field presence (~20) |
| `src/kernel/actGateChecks.redteam.test.js` | Adversarial: layer bypass, cycles, orphan nodes, threshold abuse (~35) |
| `src/plans/act/act.test.js` | Builder output, loader registration, seed passes all gates (~10) |

### Modified Files
| File | Change |
|------|--------|
| `src/plans/loader.js` | Static import of `actDefinition` + `buildNewActProject`, add to registry |
| `src/kernel/gateEvaluator.js` | `if (project.plan?.id === "act") errors.push(...runActGateChecks(...))` |
| `src/kernel/trackPolicies.js` | Add `act` entry to track policy map |
| `src/utils/rationaleGuidance.js` | Add ACT section-specific guidance (10 templates × sections) |
| `server/server.mjs` | Add `"act"` to plan allowlist in POST /api/project/create |

### Key Architectural Decisions
- **Layer enforcement** is ACT's distinguishing gate feature — decision nodes must be control-layer only
- **Graph connectivity** validated via BFS from entry_point — unreachable nodes are dead agent logic
- **Cross-phase checks are heavy** — T1, T2, T4, T5, T6 all read prior phases via `project` param
- **Plan-ID-based dispatch** in gateEvaluator (not track constant) — more flexible for future tracks
- **Zero new integration points** — follows AAT pattern exactly
- **`lanSync.js` unaffected** — stays on localStorage per existing design
