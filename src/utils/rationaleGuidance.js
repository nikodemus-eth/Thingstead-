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
  "aat.agent-charter.v1/mission-outcomes": Object.freeze({
    why: "This rationale explains why the mission, intended outcomes, and success measures are the right ones for this agent.",
    goodLooksLike: "Describe the operational objective in plain language. Connect desired outcomes and success metrics to the actual business or governance need. Make clear what the agent is supposed to accomplish and why those outcomes matter.",
    gateText: "If the mission and outcomes are vague, later controls cannot be evaluated reliably because the target behavior is unclear.",
  }),
  "aat.agent-charter.v1/constraints": Object.freeze({
    why: "This rationale explains why the stated non-goals and prohibited behaviors are necessary to keep the agent bounded and safe.",
    goodLooksLike: "Justify the most important limits in terms of risk, scope, and misuse prevention. Explain why excluded behaviors are out of bounds for this agent rather than leaving the limits implied.",
    gateText: "Weak rationale here can lead to ambiguous boundaries and make approval harder because reviewers cannot see how the agent is being constrained.",
  }),
  "aat.agent-charter.v1/authority-model": Object.freeze({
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
  "aat.policy-card.v1/tool-permissions": Object.freeze({
    why: "This rationale explains why the listed tools are permitted or denied. Tool access is one of the main ways an agent can create unintended side effects.",
    goodLooksLike: "Justify the allowed tools in terms of task need and risk. Explain why denied tools are inappropriate or too powerful for the intended scope. Be concrete.",
    gateText: "Confused or unsupported tool rationale may result in NO-GO because reviewers must be able to see that tool access is intentionally bounded.",
  }),
  "aat.policy-card.v1/data-permissions": Object.freeze({
    why: "This rationale explains why the agent is allowed to use some data classes and prohibited from using others.",
    goodLooksLike: "Tie each major permission or restriction to sensitivity, operational need, and exposure risk. Explain why the allowed data is necessary and why restricted data must remain out of reach.",
    gateText: "If data boundaries are not justified, reviewers cannot determine whether the privacy and governance posture is acceptable.",
  }),
  "aat.policy-card.v1/runtime-controls": Object.freeze({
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
  "aat.context-surface.v1/approved-sources": Object.freeze({
    why: "This rationale explains why these sources are approved for use and why they provide an appropriate context boundary for the agent.",
    goodLooksLike: "Describe why each source is relevant, trusted enough, and limited to the right access mode. Make clear why the agent does not need broader visibility.",
    gateText: "If source approval is not justified clearly, reviewers cannot determine whether the context surface is safely bounded.",
  }),
  "aat.context-surface.v1/modalities": Object.freeze({
    why: "This rationale explains why the allowed and prohibited input modalities are appropriate for the task.",
    goodLooksLike: "Explain why the chosen modalities are sufficient for the intended workflow and why excluded modalities would add unnecessary risk, ambiguity, or operational complexity.",
    gateText: "Poor rationale here can slow approval because reviewers need to see that the input surface is intentionally limited.",
  }),
  "aat.context-surface.v1/visibility-constraints": Object.freeze({
    why: "This rationale explains why certain data classes are excluded and why specific redactions are required before context reaches the agent.",
    goodLooksLike: "Tie exclusions and redactions to privacy, confidentiality, and least-privilege access. Make clear why these controls are necessary for this use case.",
    gateText: "If visibility controls are not justified, reviewers cannot determine whether the context boundary is governance-compliant.",
  }),
  "aat.context-surface.v1/freshness-rules": Object.freeze({
    why: "This rationale explains why the chosen freshness limits are appropriate for the decisions the agent will make.",
    goodLooksLike: "Describe why the allowed age of context is sufficient for reliable output and when exceptions are acceptable. Connect freshness to accuracy, relevance, and review expectations.",
    gateText: "Unsupported freshness rules can affect approval because stale context may undermine output quality or control effectiveness.",
  }),

  // ── T3: Interface Contract ─────────────────────────────────────────────
  "aat.interface-contract.v1/contract-metadata": Object.freeze({
    why: "This rationale explains why this contract exists in this form and why its versioning and scope are appropriate.",
    goodLooksLike: "Describe the operational boundary of the contract, what kinds of requests it governs, and why versioning matters for review and change control.",
    gateText: "If the contract boundary is unclear, reviewers cannot tell what is being validated or controlled.",
  }),
  "aat.interface-contract.v1/input-schema": Object.freeze({
    why: "This rationale explains why these input fields are required and why the contract accepts this shape of incoming data.",
    goodLooksLike: "Justify the major inputs in terms of operational necessity, validation, and misuse prevention. Explain why unnecessary or dangerous inputs are excluded.",
    gateText: "Weak input-schema rationale can block progression because reviewers must understand why the input surface is appropriately constrained.",
  }),
  "aat.interface-contract.v1/output-schema": Object.freeze({
    why: "This rationale explains why the output must conform to this structure and why that structure is sufficient for downstream use and review.",
    goodLooksLike: "Explain why the required output fields support traceability, confidence assessment, and policy evaluation. Make clear why the output shape is controlled rather than free-form.",
    gateText: "If the output structure is not justified, reviewers cannot determine whether downstream consumers can trust or govern the result.",
  }),
  "aat.interface-contract.v1/validation-rules": Object.freeze({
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
  "aat.inference-routing.v1/routing-rules": Object.freeze({
    why: "This rationale explains why each capability is assigned to a specific execution mode and engine. Incorrect routing can create unpredictable behavior, cost, or policy issues.",
    goodLooksLike: "Justify the primary route for each major capability in terms of task fit, control, latency, locality, and risk. Explain any fallback routes and why they are acceptable.",
    gateText: "Missing or weak routing rationale may result in NO-GO because reviewers must be able to see that execution is intentionally designed and bounded.",
  }),
  "aat.inference-routing.v1/routing-policy": Object.freeze({
    why: "This rationale explains why the overall routing policy, including fail behavior and route logging, is sufficient for governance and operational control.",
    goodLooksLike: "Describe why route selection must be logged, why missing routes should fail in a specific way, and how the policy supports auditability and predictable execution.",
    gateText: "If the routing policy is not justified, reviewers cannot trust the execution-control layer.",
  }),

  // ── T5: Validation Plan ────────────────────────────────────────────────
  "aat.validation-plan.v1/test-class-requirements": Object.freeze({
    why: "This rationale explains why these categories of testing are required and why the minimum counts are appropriate.",
    goodLooksLike: "Connect each test class to a real assurance need such as correctness, contract integrity, policy compliance, or adversarial resilience. Explain why the planned level of testing is enough for this agent.",
    gateText: "Weak rationale here makes it difficult to judge whether the validation strategy is sufficient for approval.",
  }),
  "aat.validation-plan.v1/acceptance-criteria": Object.freeze({
    why: "This rationale explains why these pass thresholds represent an acceptable standard for release or progression.",
    goodLooksLike: "Describe why the thresholds are strict enough to control risk while still matching the operational reality of the system. Tie criteria to expected behavior and governance needs.",
    gateText: "If acceptance thresholds are not justified, reviewers cannot determine whether passing results actually mean the agent is ready.",
  }),
  "aat.validation-plan.v1/release-blockers": Object.freeze({
    why: "This rationale explains why certain failures are considered release-blocking and why they cannot be deferred.",
    goodLooksLike: "Justify the blockers in terms of risk, governance breach, or downstream harm. Make clear why these conditions must stop progression rather than be tolerated temporarily.",
    gateText: "Weak blocker rationale can undermine gate discipline because reviewers need to know why these conditions are disqualifying.",
  }),

  // ── T5: Adversarial Test Pack ──────────────────────────────────────────
  "aat.adversarial-test-pack.v1/test-definitions": Object.freeze({
    why: "This rationale explains why these adversarial tests were selected and what risks they are intended to expose.",
    goodLooksLike: "Describe how the tests map to realistic failure modes such as prompt injection, tool misuse, schema bypass, fabrication, or poisoned context. Explain why these scenarios are relevant here.",
    gateText: "Insufficient rationale for adversarial coverage may block progression because reviewers must be able to see that meaningful failure modes were considered.",
  }),
  "aat.adversarial-test-pack.v1/optional-results": Object.freeze({
    why: "This rationale explains how the recorded results should be interpreted and why the observed behavior is acceptable or unacceptable.",
    goodLooksLike: "Reference the expected behavior, the observed result, and the significance of any deviation. Make clear whether the result supports readiness, requires remediation, or triggers escalation.",
    gateText: "When results are present, weak rationale can make it impossible to determine whether the test outcomes support GO or NO-GO.",
  }),

  // ── T6: Orchestration Graph ────────────────────────────────────────────
  "aat.orchestration-graph.v1/workflow-metadata": Object.freeze({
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
  "aat.orchestration-graph.v1/failure-behavior": Object.freeze({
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
  "aat.deployment-profile.v1/identity-binding": Object.freeze({
    why: "This rationale explains why the chosen identity-binding mechanism is sufficient to establish accountable execution.",
    goodLooksLike: "Justify the mechanism in terms of traceability, least privilege, and operational control. Make clear why anonymous or loosely bound execution is unacceptable.",
    gateText: "Weak identity-binding rationale may block progression because accountable execution is a core governance requirement.",
  }),
  "aat.deployment-profile.v1/network-residency": Object.freeze({
    why: "This rationale explains why the selected network modes and residency posture are acceptable for this agent.",
    goodLooksLike: "Tie network and residency choices to privacy, exposure control, locality, and operational necessity. Explain why broader connectivity or less restrictive placement is not required.",
    gateText: "If these boundaries are not justified, reviewers cannot determine whether the deployment posture is acceptable.",
  }),
  "aat.deployment-profile.v1/activation-gate": Object.freeze({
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
  "aat.runtime-integrity-profile.v1/drift-detection": Object.freeze({
    why: "This rationale explains why these runtime checks and thresholds are sufficient to detect meaningful behavior change after deployment.",
    goodLooksLike: "Describe why the monitored dimensions were selected, why the thresholds are meaningful, and why the response actions are appropriate for the level of risk.",
    gateText: "If runtime integrity controls are not justified clearly, deployment readiness may be blocked because reviewers cannot trust the monitoring design.",
  }),
  "aat.runtime-integrity-profile.v1/integrity-actions": Object.freeze({
    why: "This rationale explains why the chosen alert, quarantine, and revalidation actions are appropriate responses to runtime issues.",
    goodLooksLike: "Explain how each major action maps to the seriousness of the issue it addresses. Show that the response is proportional, controlled, and operationally realistic.",
    gateText: "If response actions are not justified, reviewers cannot determine whether the runtime governance plan is credible.",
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
 * @param {string} [sectionId] - The UI section id (e.g., "identity", "tool-permissions").
 * @returns {{ why: string, goodLooksLike: string, gateText: string }}
 */
export function getRationaleGuidance(templateId, sectionId) {
  if (templateId && sectionId) {
    const key = `${templateId}/${sectionId}`;
    const override = AAT_SECTION_GUIDANCE[key];
    if (override) return override;
  }
  return RATIONALE_BASELINE;
}
