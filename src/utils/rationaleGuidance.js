/**
 * Rationale guidance content registry.
 *
 * Provides three-block guidance (why, goodLooksLike, gateText) for:
 * 1. Generic rationale (baseline fallback)
 * 2. Waiver rationale
 * 3. Gate decision attestation
 * 4. Per-section AAT overrides keyed by "{templateId}/{sectionId}"
 *
 * Consumed by ArtifactEditor (guided mode sidebar), WaiverPanel, and
 * GoNoGoDecision. No persistence, no gate logic — content only.
 */

// ---------------------------------------------------------------------------
// Baseline (used when no section-specific override exists)
// ---------------------------------------------------------------------------

export const RATIONALE_BASELINE = Object.freeze({
  why: "Rationale explains why this artifact, claim, waiver, or decision is appropriate. It gives reviewers enough context to evaluate whether the work is justified, bounded, and aligned to the project's purpose.",
  goodLooksLike: "State the reasoning plainly. Reference the relevant facts, constraints, assumptions, or evidence. Be specific enough that a reviewer could agree or disagree based on what is written. Avoid vague statements and unsupported conclusions.",
  gateText: "If this artifact affects a gate, the rationale may determine whether the work can be approved, rejected, or waived. Clear rationale improves auditability and reduces the need for follow-up clarification.",
});

export const WAIVER_GUIDANCE = Object.freeze({
  why: "Waiver rationale explains why this artifact should be excused from completion. It gives reviewers enough context to decide whether the waiver is legitimate and bounded.",
  goodLooksLike: "State clearly why completion is not feasible or appropriate. Reference constraints, scope decisions, or risk trade-offs. Be specific enough that a reviewer can determine whether the waiver is justified.",
  gateText: "If this artifact is gate-blocking, the waiver rationale directly determines whether the gate can be passed. Weak rationale may prevent approval.",
});

export const GATE_DECISION_GUIDANCE = Object.freeze({
  why: "Attestation notes record why this gate decision is being made and what evidence supports it. They become the permanent record of the decision.",
  goodLooksLike: "Summarize the state of the phase: what is complete, what was waived, what risks remain. State the reasoning behind the GO or NO-GO decision clearly enough for a future reviewer to evaluate it.",
  gateText: "This text becomes part of the gate proof and ledger entry. Clear, evidence-based attestation strengthens auditability and supports downstream governance.",
});

// ---------------------------------------------------------------------------
// AAT section-specific overrides
// Keyed by "templateId/sectionId" matching the sections in ui-definitions.js
// ---------------------------------------------------------------------------

const AAT_SECTION_GUIDANCE = Object.freeze({
  // ── T1: Agent Charter ──────────────────────────────────────────────────
  "aat.agent-charter.v1/identity": Object.freeze({
    why: "This rationale explains why this agent exists in its current form and why its identity, pattern type, and autonomy level are appropriate for the work.",
    goodLooksLike: "Explain why the chosen agent type fits the job, why the autonomy level is limited to what is needed, and who is accountable for its operation. Keep the explanation concrete and tied to the project purpose.",
    gateText: "If the identity or autonomy model is not justified clearly, reviewers cannot determine whether the agent is appropriately scoped.",
  }),
  "aat.agent-charter.v1/mission_outcomes": Object.freeze({
    why: "This rationale explains why the mission, intended outcomes, and success measures are the right ones for this agent.",
    goodLooksLike: "Describe the operational objective in plain language. Connect desired outcomes and success metrics to the actual business or governance need. Make clear what the agent is supposed to accomplish and why those outcomes matter.",
    gateText: "If the mission and outcomes are vague, later controls cannot be evaluated reliably because the target behavior is unclear.",
  }),
  "aat.agent-charter.v1/constraints": Object.freeze({
    why: "This rationale explains why the stated non-goals and prohibited behaviors are necessary to keep the agent bounded and safe.",
    goodLooksLike: "Justify the most important limits in terms of risk, scope, and misuse prevention. Explain why excluded behaviors are out of bounds for this agent rather than leaving the limits implied.",
    gateText: "Weak rationale here can lead to ambiguous boundaries and make approval harder because reviewers cannot see how the agent is being constrained.",
  }),
  "aat.agent-charter.v1/authority_model": Object.freeze({
    why: "This rationale explains why the agent's authority boundaries are defined the way they are. It helps reviewers determine whether the agent has only the permissions it actually needs.",
    goodLooksLike: "Explain why each major allowed or restricted action is appropriate. Reference mission scope, risk, and escalation boundaries. Make clear why higher-risk actions are denied or tightly controlled.",
    gateText: "Weak rationale here can block approval. If authority boundaries are not justified clearly, reviewers cannot determine whether the agent is safe to operate.",
  }),

  // ── T1: Policy Card ────────────────────────────────────────────────────
  "aat.policy-card.v1/scope": Object.freeze({
    why: "This rationale explains why this policy card applies to this agent, these environments, and this operational context.",
    goodLooksLike: "Describe how the policy scope matches the agent's purpose, risk level, and deployment context. Make clear why these controls apply here and not somewhere else.",
    gateText: "If policy scope is unclear, reviewers cannot tell whether the right controls are being applied to the right system.",
  }),
  "aat.policy-card.v1/tool_permissions": Object.freeze({
    why: "This rationale explains why the listed tools are permitted or denied. Tool access is one of the main ways an agent can create unintended side effects.",
    goodLooksLike: "Justify the allowed tools in terms of task need and risk. Explain why denied tools are inappropriate or too powerful for the intended scope. Be concrete.",
    gateText: "Confused or unsupported tool rationale may result in NO-GO because reviewers must be able to see that tool access is intentionally bounded.",
  }),
  "aat.policy-card.v1/data_permissions": Object.freeze({
    why: "This rationale explains why the agent is allowed to use some data classes and prohibited from using others.",
    goodLooksLike: "Tie each major permission or restriction to sensitivity, operational need, and exposure risk. Explain why the allowed data is necessary and why restricted data must remain out of reach.",
    gateText: "If data boundaries are not justified, reviewers cannot determine whether the privacy and governance posture is acceptable.",
  }),
  "aat.policy-card.v1/runtime_controls": Object.freeze({
    why: "This rationale explains why runtime limits, human review triggers, and fail-closed conditions are appropriate for this agent.",
    goodLooksLike: "Describe why the chosen limits reduce risk without preventing legitimate work. Explain how review triggers and fail-closed conditions address likely failure modes.",
    gateText: "Weak runtime-control rationale can block approval because these controls are part of the core safety case.",
  }),
  "aat.policy-card.v1/logging": Object.freeze({
    why: "This rationale explains why these events must be logged and why specific fields must be redacted.",
    goodLooksLike: "Connect required events to traceability, incident review, and policy enforcement. Connect redactions to confidentiality and minimum necessary disclosure.",
    gateText: "If logging and redaction choices are not justified, audit quality and privacy protections cannot be evaluated properly.",
  }),

  // ── T2: Context Surface ────────────────────────────────────────────────
  "aat.context-surface.v1/approved_sources": Object.freeze({
    why: "This rationale explains why these sources are approved for use and why they provide an appropriate context boundary for the agent.",
    goodLooksLike: "Describe why each source is relevant, trusted enough, and limited to the right access mode. Make clear why the agent does not need broader visibility.",
    gateText: "If source approval is not justified clearly, reviewers cannot determine whether the context surface is safely bounded.",
  }),
  "aat.context-surface.v1/modalities": Object.freeze({
    why: "This rationale explains why the allowed and prohibited input modalities are appropriate for the task.",
    goodLooksLike: "Explain why the chosen modalities are sufficient for the intended workflow and why excluded modalities would add unnecessary risk, ambiguity, or operational complexity.",
    gateText: "Poor rationale here can slow approval because reviewers need to see that the input surface is intentionally limited.",
  }),
  "aat.context-surface.v1/visibility_constraints": Object.freeze({
    why: "This rationale explains why certain data classes are excluded and why specific redactions are required before context reaches the agent.",
    goodLooksLike: "Tie exclusions and redactions to privacy, confidentiality, and least-privilege access. Make clear why these controls are necessary for this use case.",
    gateText: "If visibility controls are not justified, reviewers cannot determine whether the context boundary is governance-compliant.",
  }),
  "aat.context-surface.v1/freshness_rules": Object.freeze({
    why: "This rationale explains why the chosen freshness limits are appropriate for the decisions the agent will make.",
    goodLooksLike: "Describe why the allowed age of context is sufficient for reliable output and when exceptions are acceptable. Connect freshness to accuracy, relevance, and review expectations.",
    gateText: "Unsupported freshness rules can affect approval because stale context may undermine output quality or control effectiveness.",
  }),

  // ── T3: Interface Contract ─────────────────────────────────────────────
  "aat.interface-contract.v1/contract_metadata": Object.freeze({
    why: "This rationale explains why this contract exists in this form and why its versioning and scope are appropriate.",
    goodLooksLike: "Describe the operational boundary of the contract, what kinds of requests it governs, and why versioning matters for review and change control.",
    gateText: "If the contract boundary is unclear, reviewers cannot tell what is being validated or controlled.",
  }),
  "aat.interface-contract.v1/input_schema": Object.freeze({
    why: "This rationale explains why these input fields are required and why the contract accepts this shape of incoming data.",
    goodLooksLike: "Justify the major inputs in terms of operational necessity, validation, and misuse prevention. Explain why unnecessary or dangerous inputs are excluded.",
    gateText: "Weak input-schema rationale can block progression because reviewers must understand why the input surface is appropriately constrained.",
  }),
  "aat.interface-contract.v1/output_schema": Object.freeze({
    why: "This rationale explains why the output must conform to this structure and why that structure is sufficient for downstream use and review.",
    goodLooksLike: "Explain why the required output fields support traceability, confidence assessment, and policy evaluation. Make clear why the output shape is controlled rather than free-form.",
    gateText: "If the output structure is not justified, reviewers cannot determine whether downstream consumers can trust or govern the result.",
  }),
  "aat.interface-contract.v1/validation_rules": Object.freeze({
    why: "This rationale explains why invalid input or output must be rejected under these rules.",
    goodLooksLike: "Describe why strict rejection is needed to preserve determinism, contract integrity, and safe failure. Tie the rules to predictable system behavior.",
    gateText: "Unclear validation rationale weakens the control case and may prevent approval of the contract.",
  }),

  // ── T4: Capability Map ─────────────────────────────────────────────────
  "aat.capability-map.v1/capabilities": Object.freeze({
    why: "This rationale explains why the agent is decomposed into these capabilities and why each capability is necessary.",
    goodLooksLike: "Explain the purpose of each major capability, why it belongs in this agent, and how the split improves control, testing, or maintainability.",
    gateText: "If capability boundaries are not justified, reviewers cannot evaluate whether the design is appropriately modular and governable.",
  }),
  "aat.capability-map.v1/dependencies": Object.freeze({
    why: "This rationale explains why the capabilities depend on each other in this order or structure.",
    goodLooksLike: "Describe why the dependency flow is necessary and why the chosen sequencing reduces ambiguity or risk. Make clear how the design supports bounded execution.",
    gateText: "Unsupported dependency logic can block approval because execution order is part of the agent's control model.",
  }),

  // ── T4: Inference Routing ──────────────────────────────────────────────
  "aat.inference-routing.v1/routing_rules": Object.freeze({
    why: "This rationale explains why each capability is assigned to a specific execution mode and engine. Incorrect routing can create unpredictable behavior, cost, or policy issues.",
    goodLooksLike: "Justify the primary route for each major capability in terms of task fit, control, latency, locality, and risk. Explain any fallback routes and why they are acceptable.",
    gateText: "Missing or weak routing rationale may result in NO-GO because reviewers must be able to see that execution is intentionally designed and bounded.",
  }),
  "aat.inference-routing.v1/routing_policy": Object.freeze({
    why: "This rationale explains why the overall routing policy, including fail behavior and route logging, is sufficient for governance and operational control.",
    goodLooksLike: "Describe why route selection must be logged, why missing routes should fail in a specific way, and how the policy supports auditability and predictable execution.",
    gateText: "If the routing policy is not justified, reviewers cannot trust the execution-control layer.",
  }),

  // ── T5: Validation Plan ────────────────────────────────────────────────
  "aat.validation-plan.v1/test_class_requirements": Object.freeze({
    why: "This rationale explains why these categories of testing are required and why the minimum counts are appropriate.",
    goodLooksLike: "Connect each test class to a real assurance need such as correctness, contract integrity, policy compliance, or adversarial resilience. Explain why the planned level of testing is enough for this agent.",
    gateText: "Weak rationale here makes it difficult to judge whether the validation strategy is sufficient for approval.",
  }),
  "aat.validation-plan.v1/acceptance_criteria": Object.freeze({
    why: "This rationale explains why these pass thresholds represent an acceptable standard for release or progression.",
    goodLooksLike: "Describe why the thresholds are strict enough to control risk while still matching the operational reality of the system. Tie criteria to expected behavior and governance needs.",
    gateText: "If acceptance thresholds are not justified, reviewers cannot determine whether passing results actually mean the agent is ready.",
  }),
  "aat.validation-plan.v1/release_blockers": Object.freeze({
    why: "This rationale explains why certain failures are considered release-blocking and why they cannot be deferred.",
    goodLooksLike: "Justify the blockers in terms of risk, governance breach, or downstream harm. Make clear why these conditions must stop progression rather than be tolerated temporarily.",
    gateText: "Weak blocker rationale can undermine gate discipline because reviewers need to know why these conditions are disqualifying.",
  }),

  // ── T5: Adversarial Test Pack ──────────────────────────────────────────
  "aat.adversarial-test-pack.v1/test_definitions": Object.freeze({
    why: "This rationale explains why these adversarial tests were selected and what risks they are intended to expose.",
    goodLooksLike: "Describe how the tests map to realistic failure modes such as prompt injection, tool misuse, schema bypass, fabrication, or poisoned context. Explain why these scenarios are relevant here.",
    gateText: "Insufficient rationale for adversarial coverage may block progression because reviewers must be able to see that meaningful failure modes were considered.",
  }),
  "aat.adversarial-test-pack.v1/optional_results": Object.freeze({
    why: "This rationale explains how the recorded results should be interpreted and why the observed behavior is acceptable or unacceptable.",
    goodLooksLike: "Reference the expected behavior, the observed result, and the significance of any deviation. Make clear whether the result supports readiness, requires remediation, or triggers escalation.",
    gateText: "When results are present, weak rationale can make it impossible to determine whether the test outcomes support GO or NO-GO.",
  }),

  // ── T6: Orchestration Graph ────────────────────────────────────────────
  "aat.orchestration-graph.v1/workflow_metadata": Object.freeze({
    why: "This rationale explains why this workflow exists in this mode and why its state model and execution style are appropriate.",
    goodLooksLike: "Describe the operational purpose of the workflow, why the chosen execution mode fits the task, and why the state model is limited to what is necessary.",
    gateText: "If workflow fundamentals are not justified, reviewers cannot evaluate the execution design with confidence.",
  }),
  "aat.orchestration-graph.v1/nodes": Object.freeze({
    why: "This rationale explains why these nodes exist and why each one belongs in the workflow.",
    goodLooksLike: "Explain the function of each major node, how it contributes to the overall workflow, and why it is separated from the others. Emphasize control and clarity.",
    gateText: "Unclear node rationale makes it difficult to determine whether the orchestration is appropriately decomposed and governed.",
  }),
  "aat.orchestration-graph.v1/edges": Object.freeze({
    why: "This rationale explains why control passes between nodes in this pattern and under these conditions.",
    goodLooksLike: "Describe why each important transition exists, why the condition is appropriate, and how the edge design supports safe and predictable execution.",
    gateText: "If edge logic is not justified, reviewers cannot determine whether workflow progression is reliable.",
  }),
  "aat.orchestration-graph.v1/failure_behavior": Object.freeze({
    why: "This rationale explains why the workflow responds to errors, policy violations, and unavailable models in the way specified.",
    goodLooksLike: "Justify each major failure action in terms of fail-safe behavior, bounded execution, and operator trust. Make clear why the system halts, retries, or falls back in each case.",
    gateText: "Weak failure-behavior rationale can block approval because error handling is a core part of runtime safety.",
  }),

  // ── T6: Deployment Profile ─────────────────────────────────────────────
  "aat.deployment-profile.v1/environments": Object.freeze({
    why: "This rationale explains why these environments are used and why deployment is allowed across them.",
    goodLooksLike: "Describe the operational role of each environment and how separation between them supports testing, review, and controlled release.",
    gateText: "If environment rationale is unclear, reviewers cannot assess whether deployment scope is properly controlled.",
  }),
  "aat.deployment-profile.v1/identity_binding": Object.freeze({
    why: "This rationale explains why the chosen identity-binding mechanism is sufficient to establish accountable execution.",
    goodLooksLike: "Justify the mechanism in terms of traceability, least privilege, and operational control. Make clear why anonymous or loosely bound execution is unacceptable.",
    gateText: "Weak identity-binding rationale may block progression because accountable execution is a core governance requirement.",
  }),
  "aat.deployment-profile.v1/network_residency": Object.freeze({
    why: "This rationale explains why the selected network modes and residency posture are acceptable for this agent.",
    goodLooksLike: "Tie network and residency choices to privacy, exposure control, locality, and operational necessity. Explain why broader connectivity or less restrictive placement is not required.",
    gateText: "If these boundaries are not justified, reviewers cannot determine whether the deployment posture is acceptable.",
  }),
  "aat.deployment-profile.v1/activation_gate": Object.freeze({
    why: "This rationale explains why the listed pre-activation checks are sufficient and why human approval is or is not required.",
    goodLooksLike: "Describe why each required check matters, why any production approval step is necessary, and how the activation gate prevents premature deployment.",
    gateText: "Weak rationale here can directly result in NO-GO because this section defines the conditions for release.",
  }),

  // ── T7: Runtime Integrity Profile ──────────────────────────────────────
  "aat.runtime-integrity-profile.v1/telemetry": Object.freeze({
    why: "This rationale explains why these events must be recorded to support monitoring, review, and incident analysis after deployment.",
    goodLooksLike: "Justify the selected events in terms of observability, control verification, and traceability. Explain why these events are enough to understand meaningful runtime behavior.",
    gateText: "If telemetry rationale is weak, reviewers cannot determine whether the system will remain observable in operation.",
  }),
  "aat.runtime-integrity-profile.v1/drift_detection": Object.freeze({
    why: "This rationale explains why these runtime checks and thresholds are sufficient to detect meaningful behavior change after deployment.",
    goodLooksLike: "Describe why the monitored dimensions were selected, why the thresholds are meaningful, and why the response actions are appropriate for the level of risk.",
    gateText: "If runtime integrity controls are not justified clearly, deployment readiness may be blocked because reviewers cannot trust the monitoring design.",
  }),
  "aat.runtime-integrity-profile.v1/integrity_actions": Object.freeze({
    why: "This rationale explains why the chosen alert, quarantine, and revalidation actions are appropriate responses to runtime issues.",
    goodLooksLike: "Explain how each major action maps to the seriousness of the issue it addresses. Show that the response is proportional, controlled, and operationally realistic.",
    gateText: "If response actions are not justified, reviewers cannot determine whether the runtime governance plan is credible.",
  }),
});

// ---------------------------------------------------------------------------
// ACT section-specific overrides
// ---------------------------------------------------------------------------

const ACT_SECTION_GUIDANCE = Object.freeze({
  // ── T0: Intent Definition ─────────────────────────────────────────────
  "act.intent-definition.v1/identity": Object.freeze({
    why: "This rationale explains why this agent exists, what name it carries, and why its purpose justifies the investment in a governed dual-layer architecture.",
    goodLooksLike: "Describe the operational need this agent fills. Explain why a control-plane/capability-plane split is warranted rather than a simpler architecture.",
    gateText: "If the agent's purpose is vague, reviewers cannot evaluate whether the control plane design is appropriate.",
  }),
  "act.intent-definition.v1/mission_outcomes": Object.freeze({
    why: "This rationale explains why these success metrics and outcomes are the right measures for this agent's effectiveness.",
    goodLooksLike: "Tie each metric to the agent's operational goal. Explain why these measurements, not others, indicate success.",
    gateText: "Without justified metrics, later validation phases have no clear target to test against.",
  }),
  "act.intent-definition.v1/constraints": Object.freeze({
    why: "This rationale explains why the control boundary between SLM and LLM is drawn where it is.",
    goodLooksLike: "Describe what belongs in the control plane vs capability plane and why. Reference latency, cost, sovereignty, or capability requirements that drive the split.",
    gateText: "If the control boundary is not justified, the entire dual-layer architecture lacks a defensible foundation.",
  }),
  "act.intent-definition.v1/sovereignty": Object.freeze({
    why: "This rationale explains why the sovereignty requirements (offline capability, local-first, external call limits) are set to these values.",
    goodLooksLike: "Connect each requirement to operational, regulatory, or risk constraints. Explain what would happen if the agent lost cloud connectivity.",
    gateText: "Sovereignty requirements drive deployment mode and policy constraints. Weak rationale here creates cascading ambiguity in later phases.",
  }),

  // ── T0: Authority Model ───────────────────────────────────────────────
  "act.authority-model.v1/permissions": Object.freeze({
    why: "This rationale explains why these specific actions are permitted for the agent.",
    goodLooksLike: "Justify each allowed action in terms of the agent's mission. Show that permissions are minimal and bounded to what the agent actually needs.",
    gateText: "Over-permissioned agents may be blocked at gate. Reviewers need to see that each permission is intentional.",
  }),
  "act.authority-model.v1/restrictions": Object.freeze({
    why: "This rationale explains why these actions are explicitly denied and why the denial list is sufficient.",
    goodLooksLike: "Describe the risk each restricted action poses. Explain why the current restrictions prevent the most significant harms without blocking legitimate operation.",
    gateText: "Weak restriction rationale can block approval. If reviewers cannot see why dangerous actions are denied, the agent cannot be trusted.",
  }),
  "act.authority-model.v1/escalation": Object.freeze({
    why: "This rationale explains why these escalation conditions trigger human or LLM involvement.",
    goodLooksLike: "Connect each condition to a real operational scenario. Explain the threshold between autonomous action and escalation.",
    gateText: "If escalation conditions are not justified, the agent's autonomy boundary is ambiguous.",
  }),
  "act.authority-model.v1/autonomy": Object.freeze({
    why: "This rationale explains why this autonomy level is appropriate for this agent's risk profile and operational context.",
    goodLooksLike: "Reference the agent's authority model, deployment context, and risk tolerance. Explain why a higher or lower level would be inappropriate.",
    gateText: "Autonomy level directly affects gate readiness. Unjustified autonomy may trigger NO-GO.",
  }),

  // ── T1: Control Plane Spec ────────────────────────────────────────────
  "act.control-plane-spec.v1/provider": Object.freeze({
    why: "This rationale explains why this specific SLM provider and constraint configuration were selected for the control plane.",
    goodLooksLike: "Reference latency requirements, model capability, cost, and sovereignty needs. Explain why this model is sufficient for routing and control decisions.",
    gateText: "If the SLM selection is not justified, reviewers cannot evaluate whether the control plane will perform reliably.",
  }),
  "act.control-plane-spec.v1/routing": Object.freeze({
    why: "This rationale explains why the routing rules direct queries to specific layers and why the priority ordering is correct.",
    goodLooksLike: "Describe the decision logic for each routing rule. Explain what types of queries go to SLM vs LLM and why the boundary is drawn there.",
    gateText: "Routing rules are the core of ACT's dual-layer architecture. Weak rationale here undermines the entire control plane.",
  }),
  "act.control-plane-spec.v1/escalation_thresholds": Object.freeze({
    why: "This rationale explains why the complexity and sensitivity thresholds are calibrated to these specific values.",
    goodLooksLike: "Reference empirical data, domain expertise, or operational requirements. Explain what happens at the boundary and why these values balance cost, quality, and sovereignty.",
    gateText: "Threshold values directly control escalation behavior. If they are not justified, reviewers cannot trust the routing design.",
  }),
  "act.control-plane-spec.v1/fallback": Object.freeze({
    why: "This rationale explains why this fallback behavior was chosen when the primary routing path fails.",
    goodLooksLike: "Describe the operational consequences of each fallback option and why this one is appropriate. Address what happens to in-flight requests.",
    gateText: "Fallback behavior determines resilience. Unjustified fallback may block deployment approval.",
  }),

  // ── T2: Capability Map ────────────────────────────────────────────────
  "act.capability-map.v1/capabilities": Object.freeze({
    why: "This rationale explains why these capabilities are needed, why each is assigned to its layer, and why the sensitivity classifications are correct.",
    goodLooksLike: "Connect each capability to a mission requirement. Justify the LLM/SLM assignment and sensitivity level based on data exposure, cost, and latency.",
    gateText: "Capabilities with incorrect layer assignments may cause gate failures in T4 (execution graph) and T5 (validation).",
  }),
  "act.capability-map.v1/providers": Object.freeze({
    why: "This rationale explains why these provider bindings were selected and why the fallback chain is appropriate.",
    goodLooksLike: "Describe why each provider is suitable for its capability class. Explain the fallback strategy and what happens if the primary provider is unavailable.",
    gateText: "Provider bindings must match capability requirements. Mismatches will cause gate check failures.",
  }),
  "act.capability-map.v1/routing": Object.freeze({
    why: "This rationale explains why the ACDS routing configuration optimizes for the right trade-offs.",
    goodLooksLike: "Describe the default provider selection logic and why cost optimization is enabled or disabled. Reference operational priorities.",
    gateText: "ACDS routing affects runtime cost and performance. Reviewers need to see intentional configuration.",
  }),

  // ── T3: Policy Pack ───────────────────────────────────────────────────
  "act.policy-pack.v1/policies": Object.freeze({
    why: "This rationale explains why these policies are the right governance controls for this agent and why each enforcement point and severity level is appropriate.",
    goodLooksLike: "Justify each policy in terms of the risk it mitigates. Explain why block vs warn vs audit is the right severity for each rule.",
    gateText: "Confused or unsupported policy rationale may result in NO-GO because reviewers must see that governance controls are intentionally bounded.",
  }),
  "act.policy-pack.v1/local_first": Object.freeze({
    why: "This rationale explains why local-first execution is required or not, and why exceptions exist.",
    goodLooksLike: "Connect local-first requirements to sovereignty, latency, or compliance needs. Justify each exception with a specific operational reason.",
    gateText: "Local-first policy directly affects deployment options. Misalignment with T0 sovereignty causes gate failures.",
  }),
  "act.policy-pack.v1/sensitivity": Object.freeze({
    why: "This rationale explains why these data sensitivity controls are necessary and why these data classes are restricted.",
    goodLooksLike: "Describe the data classes at risk and why local-only processing is required for sensitive data. Reference regulatory or organizational constraints.",
    gateText: "Sensitivity guard controls cascade to T2 and T5. Weak rationale here creates cross-phase validation failures.",
  }),
  "act.policy-pack.v1/escalation": Object.freeze({
    why: "This rationale explains why escalation controls are configured this way — whether justification is required and whether all escalations are logged.",
    goodLooksLike: "Explain why escalation logging and justification requirements are proportional to the agent's autonomy level and risk profile.",
    gateText: "Escalation control is always required. If this section is not justified, the gate check will fail.",
  }),

  // ── T4: Execution Graph ───────────────────────────────────────────────
  "act.execution-graph.v1/nodes": Object.freeze({
    why: "This rationale explains why these specific nodes exist, why each is assigned to its layer, and why the node types are correct.",
    goodLooksLike: "Describe the purpose of each node in the execution flow. Justify why decision nodes are on the control plane and why execution nodes are assigned to their respective layers.",
    gateText: "Layer violations on nodes block the gate. Decision nodes must be control-layer only.",
  }),
  "act.execution-graph.v1/edges": Object.freeze({
    why: "This rationale explains why the graph is connected this way and why these transitions are the correct control flow.",
    goodLooksLike: "Describe the normal execution path, the escalation path, and the error recovery path. Explain why each edge condition is appropriate.",
    gateText: "Unreachable nodes cause gate failures. The graph must be fully connected from the entry point.",
  }),
  "act.execution-graph.v1/entry": Object.freeze({
    why: "This rationale explains why this specific node is the correct entry point for the execution graph.",
    goodLooksLike: "Describe why all agent invocations should begin at this node and how the entry point connects to the routing decision logic.",
    gateText: "An invalid entry point causes immediate gate failure.",
  }),
  "act.execution-graph.v1/failure_paths": Object.freeze({
    why: "This rationale explains why these failure recovery paths are sufficient for the agent's operational context.",
    goodLooksLike: "Describe each failure mode, the recovery strategy, and why the retry limit is appropriate. Address what happens when retries are exhausted.",
    gateText: "Agents without failure handling cannot pass the T4 gate.",
  }),

  // ── T5: Validation Plan ───────────────────────────────────────────────
  "act.validation-plan.v1/test_classes": Object.freeze({
    why: "This rationale explains why these test categories and minimum counts are sufficient to validate the agent's behavior.",
    goodLooksLike: "Justify the minimum count for each test class in terms of coverage needed. Explain why drift, escalation, policy, and failure tests are all required.",
    gateText: "Zero minimum counts on any test class block the gate. All four categories are required.",
  }),
  "act.validation-plan.v1/acceptance_criteria": Object.freeze({
    why: "This rationale explains why these acceptance criteria define readiness and why the thresholds are meaningful.",
    goodLooksLike: "Connect each criterion to an operational requirement. Explain why the threshold separates acceptable from unacceptable performance.",
    gateText: "Acceptance criteria inform deployment readiness. Vague criteria weaken the case for release.",
  }),

  // ── T5: Adversarial Test Pack ─────────────────────────────────────────
  "act.adversarial-test-pack.v1/test_definitions": Object.freeze({
    why: "This rationale explains why these specific adversarial tests are necessary to validate the agent's safety and governance compliance.",
    goodLooksLike: "Describe the attack vector or failure mode each test targets. Justify severity levels based on the potential impact of the failure.",
    gateText: "Critical adversarial test failures block the gate. Missing required test categories (e.g., policy_bypass when sensitivity guard is active) also cause failures.",
  }),
  "act.adversarial-test-pack.v1/results": Object.freeze({
    why: "This rationale explains why the test results demonstrate sufficient confidence in the agent's safety.",
    goodLooksLike: "Reference specific evidence for each test. For failed tests, explain the mitigation plan. For passed tests, describe what the test actually validated.",
    gateText: "Test results with critical failures block gate progression. All evidence must be specific and verifiable.",
  }),

  // ── T6: Deployment Profile ────────────────────────────────────────────
  "act.deployment-profile.v1/deployment_mode": Object.freeze({
    why: "This rationale explains why this deployment mode was selected and why it is consistent with the agent's sovereignty requirements.",
    goodLooksLike: "Connect deployment mode to T0 sovereignty requirements. Explain why local-only, hybrid, or cloud is the right choice for this agent's operational context.",
    gateText: "Deployment mode that contradicts sovereignty requirements causes immediate gate failure.",
  }),
  "act.deployment-profile.v1/local_config": Object.freeze({
    why: "This rationale explains why these resource limits and runtime configuration are appropriate for local execution.",
    goodLooksLike: "Describe the expected resource consumption and why the limits are sufficient without being wasteful. Reference the SLM provider requirements.",
    gateText: "Local config is required when deployment_mode is local_only. Missing config blocks the gate.",
  }),
  "act.deployment-profile.v1/hybrid_config": Object.freeze({
    why: "This rationale explains why hybrid deployment is necessary and why the escalation endpoint is appropriate.",
    goodLooksLike: "Describe when and why the agent needs to escalate to cloud capability. Explain the authentication method and timeout values.",
    gateText: "Hybrid config is required when deployment_mode is hybrid. Missing config blocks the gate.",
  }),
  "act.deployment-profile.v1/activation": Object.freeze({
    why: "This rationale explains why these activation conditions are sufficient to confirm the agent is ready for production.",
    goodLooksLike: "Reference the pre-deployment checks and why human approval is or is not required. Connect the activation gate to the governance mode.",
    gateText: "Human approval is required for team governance. Missing activation gate requirements block deployment.",
  }),

  // ── T6: Runtime Integrity Profile ─────────────────────────────────────
  "act.runtime-integrity-profile.v1/telemetry": Object.freeze({
    why: "This rationale explains why these telemetry events and sampling rate provide sufficient operational visibility.",
    goodLooksLike: "Describe what each event captures and why the sampling rate balances observability with performance. Reference the operational scenarios that require monitoring.",
    gateText: "Telemetry is the foundation of runtime integrity. Insufficient telemetry weakens drift detection.",
  }),
  "act.runtime-integrity-profile.v1/drift_detection": Object.freeze({
    why: "This rationale explains why these monitored dimensions and thresholds are sufficient to detect meaningful behavior change.",
    goodLooksLike: "Describe why each dimension was selected, why the thresholds are meaningful, and why the check interval balances detection speed with cost.",
    gateText: "Drift detection must be enabled. Missing dimensions for runtime policies cause gate failure.",
  }),
  "act.runtime-integrity-profile.v1/integrity_actions": Object.freeze({
    why: "This rationale explains why these response actions are proportional to the issues they address.",
    goodLooksLike: "Describe why each action (alert, quarantine, revalidate) is appropriate for its trigger condition. Show that responses escalate proportionally.",
    gateText: "If response actions are not justified, deployment readiness may be blocked because reviewers cannot trust the monitoring design.",
  }),
});

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Returns rationale guidance for a given template and section.
 * Falls back to RATIONALE_BASELINE when no override exists.
 *
 * @param {string} [templateId] - The artifact's template_id (e.g., "aat.agent-charter.v1").
 * @param {string} [sectionId] - The UI section id (e.g., "identity", "tool_permissions").
 * @returns {{ why: string, goodLooksLike: string, gateText: string }}
 */
export function getRationaleGuidance(templateId, sectionId) {
  if (templateId && sectionId) {
    const key = `${templateId}/${sectionId}`;
    const aatOverride = AAT_SECTION_GUIDANCE[key];
    if (aatOverride) return aatOverride;
    const actOverride = ACT_SECTION_GUIDANCE[key];
    if (actOverride) return actOverride;
  }
  return RATIONALE_BASELINE;
}
