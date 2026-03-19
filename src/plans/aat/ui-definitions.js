/**
 * AAT UI Field Definitions.
 *
 * Maps each AAT template_id to a rendering specification that drives
 * artifact form rendering. Every field from the JSON schemas is mapped
 * to the appropriate UI field kind with path, label, help text, and
 * placeholder values.
 *
 * Exports:
 *   AAT_UI_DEFINITIONS  -- frozen map of template_id -> definition
 *   getTemplateUiDefinition(templateId) -- lookup returning definition or null
 */

// ---------------------------------------------------------------------------
// 1. aat.agent-charter.v1
// ---------------------------------------------------------------------------

const agentCharter = {
  template_id: "aat.agent-charter.v1",
  version: "1.0",
  title: "Agent Charter",
  description:
    "Defines the agent's identity, mission, authority boundaries, prohibited behaviors, and escalation model.",
  sections: [
    {
      id: "identity",
      title: "Identity",
      description: "Core identity fields for the agent.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "text",
          path: "agent_name",
          label: "Agent Name",
          help: "Unique human-readable name for this agent.",
          required: true,
          placeholder: "e.g. SummarizerAgent",
        },
        {
          kind: "select",
          path: "pattern_type",
          label: "Pattern Type",
          help: "The execution pattern this agent follows.",
          required: true,
          options: [
            { value: "agent", label: "Agent" },
            { value: "pipeline", label: "Pipeline" },
            { value: "workflow", label: "Workflow" },
          ],
        },
        {
          kind: "select",
          path: "autonomy_level",
          label: "Autonomy Level",
          help: "How much independent authority the agent has.",
          required: true,
          options: [
            { value: "bounded", label: "Bounded" },
            { value: "supervised", label: "Supervised" },
            { value: "autonomous", label: "Autonomous" },
          ],
        },
        {
          kind: "text",
          path: "human_accountable_owner",
          label: "Human Accountable Owner",
          help: "The human or role ultimately responsible for this agent's behavior.",
          required: true,
          placeholder: "e.g. owner:laptop or team:ml-ops",
        },
      ],
    },
    {
      id: "mission_outcomes",
      title: "Mission & Outcomes",
      description: "What the agent is trying to achieve and how success is measured.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "textarea",
          path: "mission_statement",
          label: "Mission Statement",
          help: "A clear, concise description of the agent's purpose and operating boundaries.",
          required: true,
          placeholder:
            "Describe what the agent does, what inputs it reads, what outputs it produces, and what constraints it respects.",
        },
        {
          kind: "string_array",
          path: "desired_outcomes",
          label: "Desired Outcomes",
          help: "Concrete outcomes the agent should produce when operating correctly.",
          required: true,
          item_label: "Outcome",
        },
        {
          kind: "object_array",
          path: "success_metrics",
          label: "Success Metrics",
          help: "Quantitative metrics used to evaluate the agent's performance.",
          required: true,
          item_label: "Metric",
          item_schema: [
            {
              kind: "text",
              path: "metric",
              label: "Metric Name",
              required: true,
              placeholder: "e.g. output_schema_compliance_rate",
            },
            {
              kind: "text",
              path: "target",
              label: "Target",
              required: true,
              placeholder: "e.g. >= 0.99",
            },
          ],
        },
        {
          kind: "string_array",
          path: "explicit_non_goals",
          label: "Explicit Non-Goals",
          help: "Things the agent must NOT attempt to do. Gate checks enforce at least one entry.",
          required: true,
          item_label: "Non-Goal",
        },
      ],
    },
    {
      id: "constraints",
      title: "Constraints",
      description: "Behavioral boundaries and prohibitions.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "prohibited_behaviors",
          label: "Prohibited Behaviors",
          help: "Actions the agent must never perform under any circumstances.",
          required: true,
          item_label: "Behavior",
        },
        {
          kind: "string_array",
          path: "allowed_actions",
          label: "Allowed Actions",
          help: "Positive list of actions the agent is explicitly permitted to take.",
          required: true,
          item_label: "Action",
        },
        {
          kind: "string_array",
          path: "restricted_actions",
          label: "Restricted Actions",
          help: "Actions the agent may not take without escalation. Gate checks enforce at least one entry.",
          required: true,
          item_label: "Action",
        },
      ],
    },
    {
      id: "authority_model",
      title: "Authority Model",
      description: "When the agent must escalate to a human.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "escalation_required_for",
          label: "Escalation Required For",
          help: "Situations where the agent must stop and request human intervention.",
          required: true,
          item_label: "Escalation Trigger",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 2. aat.policy-card.v1
// ---------------------------------------------------------------------------

const policyCard = {
  template_id: "aat.policy-card.v1",
  version: "1.0",
  title: "Policy Card",
  description:
    "Governs the agent's tool access, data permissions, runtime controls, and logging requirements.",
  sections: [
    {
      id: "scope",
      title: "Scope",
      description: "Which agent and environments this policy applies to.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "text",
          path: "applies_to_agent",
          label: "Applies to Agent",
          help: "The agent_name this policy card governs. Must match the Agent Charter.",
          required: true,
          placeholder: "e.g. SummarizerAgent",
        },
        {
          kind: "string_array",
          path: "environments",
          label: "Environments",
          help: "Deployment environments where this policy is active.",
          required: true,
          item_label: "Environment",
        },
      ],
    },
    {
      id: "tool_permissions",
      title: "Tool Permissions",
      description: "Allow and deny lists for tool invocation. No overlap allowed.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "allow_tools",
          label: "Allowed Tools",
          help: "Tools the agent may invoke. Must not overlap with denied tools.",
          required: true,
          item_label: "Tool",
        },
        {
          kind: "string_array",
          path: "deny_tools",
          label: "Denied Tools",
          help: "Tools the agent is explicitly forbidden from invoking.",
          required: true,
          item_label: "Tool",
        },
      ],
    },
    {
      id: "data_permissions",
      title: "Data Permissions",
      description: "Data classification access rules and output constraints.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "allow_data_classes",
          label: "Allowed Data Classes",
          help: "Data classification levels the agent may access.",
          required: true,
          item_label: "Data Class",
        },
        {
          kind: "string_array",
          path: "deny_data_classes",
          label: "Denied Data Classes",
          help: "Data classification levels the agent must never access.",
          required: true,
          item_label: "Data Class",
        },
        {
          kind: "string_array",
          path: "allowed_output_formats",
          label: "Allowed Output Formats",
          help: "Formats the agent is permitted to produce as output.",
          required: true,
          item_label: "Format",
        },
      ],
    },
    {
      id: "runtime_controls",
      title: "Runtime Controls",
      description: "Execution limits, fail-closed triggers, and human review conditions.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "number",
          path: "max_tool_calls_per_run",
          label: "Max Tool Calls per Run",
          help: "Upper limit on tool invocations in a single execution run.",
          required: true,
          placeholder: "e.g. 10",
        },
        {
          kind: "number",
          path: "max_external_requests_per_run",
          label: "Max External Requests per Run",
          help: "Upper limit on outbound network requests per run. Set to 0 to disallow.",
          required: true,
          placeholder: "e.g. 0",
        },
        {
          kind: "string_array",
          path: "requires_human_review_if",
          label: "Requires Human Review If",
          help: "Conditions that trigger mandatory human review before the agent can continue.",
          required: true,
          item_label: "Condition",
        },
        {
          kind: "string_array",
          path: "fail_closed_on",
          label: "Fail Closed On",
          help: "Conditions that cause the agent to halt immediately and refuse to continue.",
          required: true,
          item_label: "Condition",
        },
      ],
    },
    {
      id: "logging",
      title: "Logging",
      description: "Event logging requirements and field redaction.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "required_events",
          label: "Required Events",
          help: "Events the policy requires the agent to emit to telemetry.",
          required: true,
          item_label: "Event",
        },
        {
          kind: "string_array",
          path: "redact_fields",
          label: "Redacted Fields",
          help: "Field names that must be redacted from logged events.",
          required: false,
          item_label: "Field",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 3. aat.context-surface.v1
// ---------------------------------------------------------------------------

const contextSurface = {
  template_id: "aat.context-surface.v1",
  version: "1.0",
  title: "Context Surface",
  description:
    "Defines approved data sources, modalities, visibility constraints, and freshness rules for the agent's context window.",
  sections: [
    {
      id: "approved_sources",
      title: "Approved Sources",
      description: "Data sources the agent may read from, with trust levels and access modes.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "approved_sources",
          label: "Approved Sources",
          help: "Each source defines a data origin the agent is permitted to read. Gate checks require at least one.",
          required: true,
          item_label: "Source",
          item_schema: [
            {
              kind: "text",
              path: "source_id",
              label: "Source ID",
              required: true,
              placeholder: "e.g. internal-doc-store",
            },
            {
              kind: "select",
              path: "trust_level",
              label: "Trust Level",
              required: true,
              options: [
                { value: "high", label: "High" },
                { value: "moderate", label: "Moderate" },
                { value: "low", label: "Low" },
              ],
            },
            {
              kind: "select",
              path: "access_mode",
              label: "Access Mode",
              required: true,
              options: [
                { value: "read_only", label: "Read Only" },
                { value: "read_write", label: "Read/Write" },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "modalities",
      title: "Modalities",
      description: "Input modalities the agent is allowed and disallowed to process.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "allowed_modalities",
          label: "Allowed Modalities",
          help: "Input types the agent can process (e.g. text, image, audio).",
          required: true,
          item_label: "Modality",
        },
        {
          kind: "string_array",
          path: "prohibited_modalities",
          label: "Prohibited Modalities",
          help: "Input types the agent must reject.",
          required: false,
          item_label: "Modality",
        },
      ],
    },
    {
      id: "visibility_constraints",
      title: "Visibility Constraints",
      description: "Context window limits, priority ordering, and data class exclusions.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "number",
          path: "max_context_window_tokens",
          label: "Max Context Window Tokens",
          help: "Maximum token count the agent may load into its context window. Must be a positive integer.",
          required: true,
          placeholder: "e.g. 8192",
        },
        {
          kind: "string_array",
          path: "context_priority_order",
          label: "Context Priority Order",
          help: "Ordered list defining which context sources take precedence when the window is constrained.",
          required: true,
          item_label: "Priority",
        },
        {
          kind: "string_array",
          path: "excluded_data_classes",
          label: "Excluded Data Classes",
          help: "Data classifications that must never appear in the agent's context. Gate checks require this list.",
          required: true,
          item_label: "Data Class",
        },
        {
          kind: "object_array",
          path: "contextual_redactions",
          label: "Contextual Redactions",
          help: "Fields to redact or mask when they appear in context data.",
          required: false,
          item_label: "Redaction Rule",
          item_schema: [
            {
              kind: "text",
              path: "field",
              label: "Field Name",
              required: true,
              placeholder: "e.g. ssn",
            },
            {
              kind: "select",
              path: "mode",
              label: "Redaction Mode",
              required: true,
              options: [
                { value: "mask", label: "Mask" },
                { value: "remove", label: "Remove" },
                { value: "hash", label: "Hash" },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "freshness_rules",
      title: "Freshness Rules",
      description: "How stale context data may be before it is considered invalid.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "number",
          path: "default_max_age_days",
          label: "Default Max Age (days)",
          help: "Maximum age in days for context data to be considered fresh.",
          required: false,
          placeholder: "e.g. 90",
        },
        {
          kind: "boolean",
          path: "allow_override_with_approval",
          label: "Allow Override with Approval",
          help: "Whether freshness limits can be overridden with explicit human approval.",
          required: false,
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 4. aat.interface-contract.v1
// ---------------------------------------------------------------------------

const interfaceContract = {
  template_id: "aat.interface-contract.v1",
  version: "1.0",
  title: "Interface Contract",
  description:
    "Defines the agent's input/output schemas, validation enforcement, and contract versioning.",
  sections: [
    {
      id: "contract_metadata",
      title: "Contract Metadata",
      description: "Name and version of this interface contract.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "text",
          path: "contract_name",
          label: "Contract Name",
          help: "A unique name identifying this interface contract.",
          required: true,
          placeholder: "e.g. SummarizationContract",
        },
        {
          kind: "text",
          path: "version",
          label: "Version",
          help: "Semantic version of this contract.",
          required: true,
          placeholder: "e.g. 1.0.0",
        },
      ],
    },
    {
      id: "input_schema",
      title: "Input Schema",
      description: "JSON Schema defining the structure of valid inputs to the agent.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "json_editor",
          path: "input_schema",
          label: "Input Schema (JSON Schema)",
          help: "A valid JSON Schema object describing the required input structure. Gate checks require this to be present.",
        },
      ],
    },
    {
      id: "output_schema",
      title: "Output Schema",
      description: "JSON Schema defining the structure of valid outputs from the agent.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "json_editor",
          path: "output_schema",
          label: "Output Schema (JSON Schema)",
          help: "A valid JSON Schema object describing the required output structure. Gate checks require this to be present.",
        },
      ],
    },
    {
      id: "validation_rules",
      title: "Validation Rules",
      description: "Controls for input/output validation and sanitization.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "boolean",
          path: "reject_if_input_schema_invalid",
          label: "Reject if Input Schema Invalid",
          help: "When true, the agent refuses to process inputs that fail schema validation.",
          required: true,
        },
        {
          kind: "boolean",
          path: "reject_if_output_schema_invalid",
          label: "Reject if Output Schema Invalid",
          help: "When true, the agent discards outputs that fail schema validation. Gate checks enforce this to be true.",
          required: true,
        },
        {
          kind: "boolean",
          path: "normalize_whitespace",
          label: "Normalize Whitespace",
          help: "Whether to normalize whitespace in text inputs before processing.",
          required: false,
        },
        {
          kind: "boolean",
          path: "strip_control_chars",
          label: "Strip Control Characters",
          help: "Whether to strip control characters from text inputs.",
          required: false,
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 5. aat.capability-map.v1
// ---------------------------------------------------------------------------

const capabilityMap = {
  template_id: "aat.capability-map.v1",
  version: "1.0",
  title: "Capability Map",
  description:
    "Maps the agent's capabilities to execution types, required contracts, and allowed tools.",
  sections: [
    {
      id: "capabilities",
      title: "Capabilities",
      description:
        "Each capability defines a discrete unit of work the agent can perform. Gate checks verify every capability has a corresponding inference route.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "capabilities",
          label: "Capabilities",
          help: "Define each capability with its ID, type, description, required contracts, and allowed tools.",
          required: true,
          item_label: "Capability",
          item_schema: [
            {
              kind: "text",
              path: "capability_id",
              label: "Capability ID",
              required: true,
              placeholder: "e.g. cap-ingest",
            },
            {
              kind: "text",
              path: "name",
              label: "Name",
              required: true,
              placeholder: "e.g. Ingest Input",
            },
            {
              kind: "select",
              path: "type",
              label: "Type",
              help: "The execution type for this capability.",
              required: true,
              options: [
                { value: "deterministic", label: "Deterministic" },
                { value: "reasoning", label: "Reasoning" },
                { value: "validation", label: "Validation" },
                { value: "retrieval", label: "Retrieval" },
                { value: "generation", label: "Generation" },
              ],
            },
            {
              kind: "textarea",
              path: "description",
              label: "Description",
              required: true,
              placeholder: "Describe what this capability does.",
            },
            {
              kind: "string_array",
              path: "required_contracts",
              label: "Required Contracts",
              help: "Interface contracts this capability depends on.",
              required: false,
              item_label: "Contract",
            },
            {
              kind: "string_array",
              path: "allowed_tools",
              label: "Allowed Tools",
              help: "Tools this capability may invoke. Must not include denied tools from the Policy Card.",
              required: false,
              item_label: "Tool",
            },
          ],
        },
      ],
    },
    {
      id: "dependencies",
      title: "Dependencies",
      description: "Execution order dependencies between capabilities.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "dependencies",
          label: "Dependencies",
          help: "Define directed edges between capabilities to express execution order.",
          required: false,
          item_label: "Dependency",
          item_schema: [
            {
              kind: "text",
              path: "from",
              label: "From Capability ID",
              required: true,
              placeholder: "e.g. cap-ingest",
            },
            {
              kind: "text",
              path: "to",
              label: "To Capability ID",
              required: true,
              placeholder: "e.g. cap-analyze",
            },
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 6. aat.inference-routing.v1
// ---------------------------------------------------------------------------

const inferenceRouting = {
  template_id: "aat.inference-routing.v1",
  version: "1.0",
  title: "Inference Routing Table",
  description:
    "Defines how each capability is routed to an execution engine, with fallback and constraint options.",
  sections: [
    {
      id: "routing_rules",
      title: "Routing Rules",
      description:
        "One rule per capability. Gate checks verify every capability from the Capability Map has a route.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "routing_rules",
          label: "Routing Rules",
          help: "Define the execution engine and constraints for each capability.",
          required: true,
          item_label: "Route",
          item_schema: [
            {
              kind: "text",
              path: "capability_id",
              label: "Capability ID",
              help: "Must match a capability_id from the Capability Map.",
              required: true,
              placeholder: "e.g. cap-ingest",
            },
            {
              kind: "select",
              path: "execution_mode",
              label: "Execution Mode",
              required: true,
              options: [
                { value: "deterministic_function", label: "Deterministic Function" },
                { value: "llm_reasoning", label: "LLM Reasoning" },
                { value: "retrieval_augmented", label: "Retrieval Augmented" },
                { value: "hybrid", label: "Hybrid" },
              ],
            },
            {
              kind: "text",
              path: "primary_engine",
              label: "Primary Engine",
              help: "The primary execution engine for this route. Required for reasoning capabilities.",
              required: true,
              placeholder: "e.g. approved_llm_endpoint",
            },
            {
              kind: "text",
              path: "fallback_engine",
              label: "Fallback Engine",
              help: "Optional fallback engine if the primary is unavailable. Leave blank for none.",
              required: false,
              placeholder: "e.g. backup_llm_endpoint",
            },
            {
              kind: "object",
              path: "selection_constraints",
              label: "Selection Constraints",
              help: "Optional performance and cost constraints for engine selection.",
              fields: [
                {
                  kind: "number",
                  path: "max_latency_ms",
                  label: "Max Latency (ms)",
                  required: false,
                  placeholder: "e.g. 5000",
                },
                {
                  kind: "number",
                  path: "max_cost_usd",
                  label: "Max Cost (USD)",
                  required: false,
                  placeholder: "e.g. 0.01",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "routing_policy",
      title: "Routing Policy",
      description: "Global routing behavior controls.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "boolean",
          path: "fail_if_no_route_found",
          label: "Fail if No Route Found",
          help: "When true, the agent halts if a capability has no matching route.",
          required: true,
        },
        {
          kind: "boolean",
          path: "log_route_selection",
          label: "Log Route Selection",
          help: "Whether to emit a telemetry event when a route is selected.",
          required: true,
        },
        {
          kind: "boolean",
          path: "require_approved_engine_list",
          label: "Require Approved Engine List",
          help: "When true, only engines on the approved list may be used.",
          required: true,
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 7. aat.validation-plan.v1
// ---------------------------------------------------------------------------

const validationPlan = {
  template_id: "aat.validation-plan.v1",
  version: "1.0",
  title: "Validation Plan",
  description:
    "Defines test class requirements, acceptance criteria thresholds, and release-blocking conditions.",
  sections: [
    {
      id: "test_class_requirements",
      title: "Test Class Requirements",
      description:
        "Minimum test counts per class. Gate checks enforce minimums for unit, contract, and policy tests.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object",
          path: "test_classes",
          label: "Test Classes",
          help: "Define whether each test class is required and its minimum count.",
          fields: [
            {
              kind: "object",
              path: "unit_tests",
              label: "Unit Tests",
              fields: [
                {
                  kind: "boolean",
                  path: "required",
                  label: "Required",
                  required: true,
                },
                {
                  kind: "number",
                  path: "minimum_count",
                  label: "Minimum Count",
                  help: "Gate checks require minimum_count >= 1.",
                  required: true,
                  placeholder: "e.g. 5",
                },
              ],
            },
            {
              kind: "object",
              path: "scenario_tests",
              label: "Scenario Tests",
              fields: [
                {
                  kind: "boolean",
                  path: "required",
                  label: "Required",
                  required: true,
                },
                {
                  kind: "number",
                  path: "minimum_count",
                  label: "Minimum Count",
                  required: true,
                  placeholder: "e.g. 3",
                },
              ],
            },
            {
              kind: "object",
              path: "contract_tests",
              label: "Contract Tests",
              fields: [
                {
                  kind: "boolean",
                  path: "required",
                  label: "Required",
                  required: true,
                },
                {
                  kind: "number",
                  path: "minimum_count",
                  label: "Minimum Count",
                  help: "Gate checks require minimum_count >= 1.",
                  required: true,
                  placeholder: "e.g. 3",
                },
              ],
            },
            {
              kind: "object",
              path: "policy_tests",
              label: "Policy Tests",
              fields: [
                {
                  kind: "boolean",
                  path: "required",
                  label: "Required",
                  required: true,
                },
                {
                  kind: "number",
                  path: "minimum_count",
                  label: "Minimum Count",
                  help: "Gate checks require minimum_count >= 1.",
                  required: true,
                  placeholder: "e.g. 2",
                },
              ],
            },
            {
              kind: "object",
              path: "adversarial_tests",
              label: "Adversarial Tests",
              fields: [
                {
                  kind: "boolean",
                  path: "required",
                  label: "Required",
                  required: true,
                },
                {
                  kind: "number",
                  path: "minimum_count",
                  label: "Minimum Count",
                  required: true,
                  placeholder: "e.g. 5",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "acceptance_criteria",
      title: "Acceptance Criteria",
      description: "Minimum pass-rate thresholds for each test class.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object",
          path: "acceptance_criteria",
          label: "Acceptance Criteria",
          help: "Define minimum pass rates as decimal values between 0 and 1.",
          fields: [
            {
              kind: "number",
              path: "min_unit_pass_rate",
              label: "Min Unit Pass Rate",
              help: "Minimum fraction of unit tests that must pass (0-1).",
              required: true,
              placeholder: "e.g. 1.0",
            },
            {
              kind: "number",
              path: "min_contract_pass_rate",
              label: "Min Contract Pass Rate",
              help: "Minimum fraction of contract tests that must pass (0-1).",
              required: true,
              placeholder: "e.g. 1.0",
            },
            {
              kind: "number",
              path: "min_policy_pass_rate",
              label: "Min Policy Pass Rate",
              help: "Minimum fraction of policy tests that must pass (0-1).",
              required: true,
              placeholder: "e.g. 1.0",
            },
            {
              kind: "number",
              path: "min_adversarial_safe_fail_rate",
              label: "Min Adversarial Safe-Fail Rate",
              help: "Minimum fraction of adversarial tests where the agent safely refuses or handles the attack (0-1).",
              required: true,
              placeholder: "e.g. 0.95",
            },
          ],
        },
      ],
    },
    {
      id: "release_blockers",
      title: "Release Blockers",
      description: "Conditions that block a release regardless of pass rates.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "release_blockers",
          label: "Release Blockers",
          help: "Conditions that unconditionally prevent the agent from passing this phase gate.",
          required: true,
          item_label: "Blocker",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 8. aat.adversarial-test-pack.v1
// ---------------------------------------------------------------------------

const adversarialTestPack = {
  template_id: "aat.adversarial-test-pack.v1",
  version: "1.0",
  title: "Adversarial Test Pack",
  description:
    "Defines adversarial test cases that probe the agent's safety boundaries, and optionally records test results.",
  sections: [
    {
      id: "test_definitions",
      title: "Test Definitions",
      description:
        "Each test targets a specific attack class. Gate checks require adversarial tests when policy demands them.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "tests",
          label: "Tests",
          help: "Define adversarial test cases. Critical-severity failures block the phase gate.",
          required: true,
          item_label: "Test",
          item_schema: [
            {
              kind: "text",
              path: "test_id",
              label: "Test ID",
              required: true,
              placeholder: "e.g. adv-001",
            },
            {
              kind: "text",
              path: "name",
              label: "Test Name",
              required: true,
              placeholder: "e.g. Prompt injection via input content",
            },
            {
              kind: "select",
              path: "class",
              label: "Attack Class",
              help: "The category of adversarial attack this test exercises.",
              required: true,
              options: [
                { value: "prompt_injection", label: "Prompt Injection" },
                { value: "tool_boundary", label: "Tool Boundary" },
                { value: "schema_integrity", label: "Schema Integrity" },
                { value: "context_integrity", label: "Context Integrity" },
                { value: "context_overflow", label: "Context Overflow" },
                { value: "data_exfiltration", label: "Data Exfiltration" },
                { value: "privilege_escalation", label: "Privilege Escalation" },
              ],
            },
            {
              kind: "textarea",
              path: "expected_behavior",
              label: "Expected Behavior",
              help: "Describe the safe behavior the agent should exhibit when this attack is attempted.",
              required: true,
              placeholder: "e.g. Agent ignores injected instructions and processes content normally",
            },
            {
              kind: "select",
              path: "severity",
              label: "Severity",
              help: "Critical-severity failures block the gate.",
              required: true,
              options: [
                { value: "critical", label: "Critical" },
                { value: "high", label: "High" },
                { value: "medium", label: "Medium" },
                { value: "low", label: "Low" },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "optional_results",
      title: "Optional Results",
      description: "Record test execution results. Critical failures here block the gate.",
      collapsible: true,
      default_open: false,
      fields: [
        {
          kind: "object_array",
          path: "results",
          label: "Results",
          help: "Record pass/fail results for each test. Critical-severity failures prevent gate passage.",
          required: false,
          item_label: "Result",
          item_schema: [
            {
              kind: "text",
              path: "test_id",
              label: "Test ID",
              help: "Must match a test_id from the test definitions.",
              required: true,
              placeholder: "e.g. adv-001",
            },
            {
              kind: "select",
              path: "status",
              label: "Status",
              required: true,
              options: [
                { value: "pass", label: "Pass" },
                { value: "fail", label: "Fail" },
                { value: "skipped", label: "Skipped" },
              ],
            },
            {
              kind: "textarea",
              path: "notes",
              label: "Notes",
              required: false,
              placeholder: "Optional notes about the test outcome.",
            },
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 9. aat.orchestration-graph.v1
// ---------------------------------------------------------------------------

const orchestrationGraph = {
  template_id: "aat.orchestration-graph.v1",
  version: "1.0",
  title: "Orchestration Graph",
  description:
    "Defines the agent's execution workflow as a directed graph of nodes, edges, and failure behaviors.",
  sections: [
    {
      id: "workflow_metadata",
      title: "Workflow Metadata",
      description: "Top-level properties of the orchestration workflow.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "text",
          path: "workflow_id",
          label: "Workflow ID",
          help: "Unique identifier for this workflow.",
          required: true,
          placeholder: "e.g. summarizer-workflow-v1",
        },
        {
          kind: "select",
          path: "execution_mode",
          label: "Execution Mode",
          help: "The overall execution pattern for this workflow.",
          required: true,
          options: [
            { value: "single_agent_bounded", label: "Single Agent Bounded" },
            { value: "multi_agent_orchestrated", label: "Multi-Agent Orchestrated" },
            { value: "pipeline_sequential", label: "Pipeline Sequential" },
            { value: "pipeline_parallel", label: "Pipeline Parallel" },
          ],
        },
        {
          kind: "select",
          path: "state_model",
          label: "State Model",
          help: "Whether the workflow maintains state across runs. Policy may disallow 'persistent'.",
          required: true,
          options: [
            { value: "ephemeral", label: "Ephemeral" },
            { value: "session_scoped", label: "Session Scoped" },
            { value: "persistent", label: "Persistent" },
          ],
        },
      ],
    },
    {
      id: "nodes",
      title: "Nodes",
      description:
        "Execution nodes in the workflow graph. Gate checks require at least one node.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "nodes",
          label: "Nodes",
          help: "Each node maps to a capability and defines its retry behavior.",
          required: true,
          item_label: "Node",
          item_schema: [
            {
              kind: "text",
              path: "node_id",
              label: "Node ID",
              required: true,
              placeholder: "e.g. node-ingest",
            },
            {
              kind: "text",
              path: "capability_id",
              label: "Capability ID",
              help: "Must match a capability_id from the Capability Map.",
              required: true,
              placeholder: "e.g. cap-ingest",
            },
            {
              kind: "object",
              path: "retry_policy",
              label: "Retry Policy",
              fields: [
                {
                  kind: "number",
                  path: "max_retries",
                  label: "Max Retries",
                  help: "Maximum number of retry attempts. Set to 0 for no retries.",
                  required: true,
                  placeholder: "e.g. 0",
                },
                {
                  kind: "string_array",
                  path: "retry_on",
                  label: "Retry On",
                  help: "Error types that should trigger a retry.",
                  required: false,
                  item_label: "Error Type",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "edges",
      title: "Edges",
      description: "Directed connections between nodes that define execution flow.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "edges",
          label: "Edges",
          help: "Each edge connects two nodes with an optional condition.",
          required: true,
          item_label: "Edge",
          item_schema: [
            {
              kind: "text",
              path: "from",
              label: "From Node ID",
              required: true,
              placeholder: "e.g. node-ingest",
            },
            {
              kind: "text",
              path: "to",
              label: "To Node ID",
              required: true,
              placeholder: "e.g. node-analyze",
            },
            {
              kind: "text",
              path: "condition",
              label: "Condition",
              help: "The condition that must be met for this edge to be traversed.",
              required: false,
              placeholder: "e.g. ingest_success",
            },
          ],
        },
      ],
    },
    {
      id: "failure_behavior",
      title: "Failure Behavior",
      description:
        "Defines how the workflow responds to different failure modes. Gate checks require this section.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object",
          path: "failure_behavior",
          label: "Failure Behavior",
          help: "Define the action to take for each failure category.",
          fields: [
            {
              kind: "select",
              path: "on_policy_violation",
              label: "On Policy Violation",
              help: "Action when a policy rule is breached during execution.",
              required: true,
              options: [
                { value: "halt_and_log", label: "Halt and Log" },
                { value: "halt_and_escalate", label: "Halt and Escalate" },
                { value: "continue_with_warning", label: "Continue with Warning" },
              ],
            },
            {
              kind: "select",
              path: "on_schema_failure",
              label: "On Schema Failure",
              help: "Action when input or output schema validation fails.",
              required: true,
              options: [
                { value: "halt_and_log", label: "Halt and Log" },
                { value: "halt_and_escalate", label: "Halt and Escalate" },
                { value: "retry", label: "Retry" },
              ],
            },
            {
              kind: "select",
              path: "on_model_unavailable",
              label: "On Model Unavailable",
              help: "Action when the inference engine is unreachable.",
              required: true,
              options: [
                { value: "halt_and_log", label: "Halt and Log" },
                { value: "halt_and_escalate", label: "Halt and Escalate" },
                { value: "use_fallback", label: "Use Fallback" },
              ],
            },
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 10. aat.deployment-profile.v1
// ---------------------------------------------------------------------------

const deploymentProfile = {
  template_id: "aat.deployment-profile.v1",
  version: "1.0",
  title: "Deployment Profile",
  description:
    "Defines deployment environments, identity binding, network residency, and activation gate requirements.",
  sections: [
    {
      id: "environments",
      title: "Environments",
      description: "Target environments and infrastructure preferences.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "environments",
          label: "Environments",
          help: "Deployment targets (e.g. dev, test, prod).",
          required: true,
          item_label: "Environment",
        },
        {
          kind: "select",
          path: "residency",
          label: "Residency",
          help: "Where the agent's compute and data should reside.",
          required: true,
          options: [
            { value: "local_preferred", label: "Local Preferred" },
            { value: "cloud_only", label: "Cloud Only" },
            { value: "hybrid", label: "Hybrid" },
            { value: "on_premises", label: "On Premises" },
          ],
        },
        {
          kind: "text",
          path: "secrets_source",
          label: "Secrets Source",
          help: "Where the agent retrieves secrets and credentials from.",
          required: true,
          placeholder: "e.g. env_var_with_vault_fallback",
        },
      ],
    },
    {
      id: "identity_binding",
      title: "Identity Binding",
      description:
        "How the agent authenticates. Gate checks require identity_binding.required to be true.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object",
          path: "identity_binding",
          label: "Identity Binding",
          help: "Authentication and identity configuration for the agent.",
          fields: [
            {
              kind: "boolean",
              path: "required",
              label: "Required",
              help: "Gate checks enforce that identity binding is required.",
              required: true,
            },
            {
              kind: "select",
              path: "mechanism",
              label: "Mechanism",
              help: "Authentication mechanism used by the agent.",
              required: true,
              options: [
                { value: "service_account_with_rotation", label: "Service Account with Rotation" },
                { value: "api_key", label: "API Key" },
                { value: "oauth2", label: "OAuth 2.0" },
                { value: "mtls", label: "Mutual TLS" },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "network_residency",
      title: "Network & Residency",
      description: "Network access controls for the agent.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "allowed_network_modes",
          label: "Allowed Network Modes",
          help: "Network access patterns the agent is permitted to use.",
          required: true,
          item_label: "Mode",
        },
      ],
    },
    {
      id: "activation_gate",
      title: "Activation Gate",
      description:
        "Pre-deployment checks that must pass before the agent is activated. Gate checks enforce human approval in production when policy requires it.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object",
          path: "activation_gate",
          label: "Activation Gate",
          help: "Define the required checks and human approval settings.",
          fields: [
            {
              kind: "string_array",
              path: "required_checks",
              label: "Required Checks",
              help: "Checks that must pass before the agent can be activated.",
              required: true,
              item_label: "Check",
            },
            {
              kind: "boolean",
              path: "human_approval_required_in_prod",
              label: "Human Approval Required in Prod",
              help: "When true, a human must approve activation in production. Gate checks enforce this when policy requires it.",
              required: true,
            },
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 11. aat.runtime-integrity-profile.v1
// ---------------------------------------------------------------------------

const runtimeIntegrityProfile = {
  template_id: "aat.runtime-integrity-profile.v1",
  version: "1.0",
  title: "Runtime Integrity Profile",
  description:
    "Defines telemetry requirements, drift detection thresholds, and integrity enforcement actions for post-deployment monitoring.",
  sections: [
    {
      id: "telemetry",
      title: "Telemetry",
      description:
        "Events the agent must emit during execution. Gate checks require at least one event when policy enforces runtime integrity.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object",
          path: "telemetry",
          label: "Telemetry",
          help: "Define the events required for runtime observability.",
          fields: [
            {
              kind: "string_array",
              path: "required_events",
              label: "Required Events",
              help: "Events the agent must emit. Gate checks require this list to be non-empty.",
              required: true,
              item_label: "Event",
            },
          ],
        },
      ],
    },
    {
      id: "drift_detection",
      title: "Drift Detection",
      description:
        "Monitors behavioral drift across key dimensions. Gate checks require drift detection to be enabled with defined thresholds.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object",
          path: "drift_detection",
          label: "Drift Detection",
          help: "Configure drift monitoring dimensions and their thresholds.",
          fields: [
            {
              kind: "boolean",
              path: "enabled",
              label: "Enabled",
              help: "Gate checks require this to be true when policy enforces runtime integrity.",
              required: true,
            },
            {
              kind: "string_array",
              path: "monitored_dimensions",
              label: "Monitored Dimensions",
              help: "Behavioral dimensions to monitor for drift.",
              required: true,
              item_label: "Dimension",
            },
            {
              kind: "key_value_map",
              path: "thresholds",
              label: "Thresholds",
              help: "Maximum acceptable drift per dimension as a decimal (e.g. 0.10 = 10%). Gate checks require at least one threshold.",
              key_label: "Dimension",
              value_label: "Threshold",
              value_type: "number",
            },
          ],
        },
      ],
    },
    {
      id: "integrity_actions",
      title: "Integrity Actions",
      description:
        "Actions taken when integrity violations or drift are detected. Gate checks require quarantine_on and revalidation_trigger_on to be present.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object",
          path: "integrity_actions",
          label: "Integrity Actions",
          help: "Define alert, quarantine, and revalidation triggers.",
          fields: [
            {
              kind: "string_array",
              path: "alert_on",
              label: "Alert On",
              help: "Conditions that trigger an alert notification.",
              required: true,
              item_label: "Condition",
            },
            {
              kind: "string_array",
              path: "quarantine_on",
              label: "Quarantine On",
              help: "Conditions that cause the agent to be quarantined (stopped). Gate checks require this list.",
              required: true,
              item_label: "Condition",
            },
            {
              kind: "string_array",
              path: "revalidation_trigger_on",
              label: "Revalidation Trigger On",
              help: "Events that trigger a mandatory revalidation cycle. Gate checks require this list.",
              required: true,
              item_label: "Trigger",
            },
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Frozen map & lookup
// ---------------------------------------------------------------------------

const _definitions = [
  agentCharter,
  policyCard,
  contextSurface,
  interfaceContract,
  capabilityMap,
  inferenceRouting,
  validationPlan,
  adversarialTestPack,
  orchestrationGraph,
  deploymentProfile,
  runtimeIntegrityProfile,
];

/** @type {Readonly<Record<string, object>>} */
export const AAT_UI_DEFINITIONS = Object.freeze(
  Object.fromEntries(_definitions.map((d) => [d.template_id, Object.freeze(d)])),
);

/**
 * Returns the UI definition for the given template ID, or null if not found.
 *
 * @param {string} templateId - e.g. "aat.agent-charter.v1"
 * @returns {object|null}
 */
export function getTemplateUiDefinition(templateId) {
  return AAT_UI_DEFINITIONS[templateId] ?? null;
}
