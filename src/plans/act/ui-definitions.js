/**
 * ACT UI Field Definitions.
 *
 * Maps each ACT template_id to a rendering specification that drives
 * artifact form rendering. Every field from the JSON schemas is mapped
 * to the appropriate UI field kind with path, label, help text, and
 * placeholder values.
 *
 * Exports:
 *   ACT_UI_DEFINITIONS  -- frozen map of template_id -> definition
 *   getActTemplateUiDefinition(templateId) -- lookup returning definition or null
 */

// ---------------------------------------------------------------------------
// 1. act.intent-definition.v1
// ---------------------------------------------------------------------------

const intentDefinition = {
  template_id: "act.intent-definition.v1",
  version: "1.0",
  title: "Intent Definition",
  description:
    "Declares the agent collective's shared intent, mission outcomes, constraints, and sovereignty model.",
  sections: [
    {
      id: "identity",
      title: "Identity",
      description: "Core identity fields for the agent collective.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "text",
          path: "collective_name",
          label: "Collective Name",
          help: "Unique human-readable name for this agent collective.",
          required: true,
          placeholder: "e.g. DataPipelineCollective",
        },
        {
          kind: "text",
          path: "collective_id",
          label: "Collective ID",
          help: "Machine-readable identifier for the collective.",
          required: true,
          placeholder: "e.g. col-data-pipeline-v1",
        },
        {
          kind: "text",
          path: "human_accountable_owner",
          label: "Human Accountable Owner",
          help: "The human or role ultimately responsible for this collective's behavior.",
          required: true,
          placeholder: "e.g. owner:platform-lead or team:ml-ops",
        },
        {
          kind: "textarea",
          path: "purpose",
          label: "Purpose",
          help: "A concise statement explaining why this collective exists.",
          required: true,
          placeholder: "Describe the collective's reason for being and the problem it solves.",
        },
      ],
    },
    {
      id: "mission_outcomes",
      title: "Mission & Outcomes",
      description: "What the collective is trying to achieve and how success is measured.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "textarea",
          path: "mission_statement",
          label: "Mission Statement",
          help: "A clear, concise description of the collective's shared mission and operating boundaries.",
          required: true,
          placeholder:
            "Describe what the collective does, what inputs it reads, what outputs it produces, and what constraints it respects.",
        },
        {
          kind: "string_array",
          path: "desired_outcomes",
          label: "Desired Outcomes",
          help: "Concrete outcomes the collective should produce when operating correctly.",
          required: true,
          item_label: "Outcome",
        },
        {
          kind: "object_array",
          path: "success_metrics",
          label: "Success Metrics",
          help: "Quantitative metrics used to evaluate the collective's performance.",
          required: true,
          item_label: "Metric",
          item_schema: [
            {
              kind: "text",
              path: "metric",
              label: "Metric Name",
              required: true,
              placeholder: "e.g. end_to_end_latency_p99",
            },
            {
              kind: "text",
              path: "target",
              label: "Target",
              required: true,
              placeholder: "e.g. <= 5000ms",
            },
          ],
        },
        {
          kind: "string_array",
          path: "explicit_non_goals",
          label: "Explicit Non-Goals",
          help: "Things the collective must NOT attempt to do.",
          required: true,
          item_label: "Non-Goal",
        },
      ],
    },
    {
      id: "constraints",
      title: "Constraints",
      description: "Behavioral boundaries and prohibitions for the collective.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "prohibited_behaviors",
          label: "Prohibited Behaviors",
          help: "Actions the collective must never perform under any circumstances.",
          required: true,
          item_label: "Behavior",
        },
        {
          kind: "string_array",
          path: "allowed_actions",
          label: "Allowed Actions",
          help: "Positive list of actions the collective is explicitly permitted to take.",
          required: true,
          item_label: "Action",
        },
        {
          kind: "string_array",
          path: "restricted_actions",
          label: "Restricted Actions",
          help: "Actions that require escalation before the collective may perform them.",
          required: true,
          item_label: "Action",
        },
      ],
    },
    {
      id: "sovereignty",
      title: "Sovereignty",
      description: "Data residency, jurisdictional, and sovereignty constraints.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "select",
          path: "data_residency",
          label: "Data Residency",
          help: "Where the collective's data must reside.",
          required: true,
          options: [
            { value: "local_only", label: "Local Only" },
            { value: "regional", label: "Regional" },
            { value: "global", label: "Global" },
            { value: "on_premises", label: "On Premises" },
          ],
        },
        {
          kind: "string_array",
          path: "jurisdictions",
          label: "Jurisdictions",
          help: "Legal jurisdictions that govern this collective's operation.",
          required: false,
          item_label: "Jurisdiction",
        },
        {
          kind: "boolean",
          path: "requires_human_in_the_loop",
          label: "Requires Human in the Loop",
          help: "Whether a human must be involved in every decision cycle.",
          required: true,
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 2. act.authority-model.v1
// ---------------------------------------------------------------------------

const authorityModel = {
  template_id: "act.authority-model.v1",
  version: "1.0",
  title: "Authority Model",
  description:
    "Defines permissions, restrictions, escalation rules, and autonomy levels for the agent collective.",
  sections: [
    {
      id: "permissions",
      title: "Permissions",
      description: "What the collective and its members are permitted to do.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "permissions",
          label: "Permissions",
          help: "Define each permission grant with scope and conditions.",
          required: true,
          item_label: "Permission",
          item_schema: [
            {
              kind: "text",
              path: "permission_id",
              label: "Permission ID",
              required: true,
              placeholder: "e.g. perm-read-data",
            },
            {
              kind: "textarea",
              path: "description",
              label: "Description",
              required: true,
              placeholder: "Describe what this permission allows.",
            },
            {
              kind: "text",
              path: "scope",
              label: "Scope",
              help: "The scope or resource this permission applies to.",
              required: true,
              placeholder: "e.g. data:customer:read",
            },
            {
              kind: "string_array",
              path: "conditions",
              label: "Conditions",
              help: "Conditions that must hold for this permission to be active.",
              required: false,
              item_label: "Condition",
            },
          ],
        },
      ],
    },
    {
      id: "restrictions",
      title: "Restrictions",
      description: "Explicit denials and boundaries the collective must not cross.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "restrictions",
          label: "Restrictions",
          help: "Define each restriction with scope and rationale.",
          required: true,
          item_label: "Restriction",
          item_schema: [
            {
              kind: "text",
              path: "restriction_id",
              label: "Restriction ID",
              required: true,
              placeholder: "e.g. deny-external-write",
            },
            {
              kind: "textarea",
              path: "description",
              label: "Description",
              required: true,
              placeholder: "Describe what this restriction prohibits.",
            },
            {
              kind: "text",
              path: "scope",
              label: "Scope",
              help: "The scope or resource this restriction applies to.",
              required: true,
              placeholder: "e.g. network:external:write",
            },
            {
              kind: "select",
              path: "enforcement",
              label: "Enforcement",
              help: "How strictly this restriction is enforced.",
              required: true,
              options: [
                { value: "hard_block", label: "Hard Block" },
                { value: "soft_warn", label: "Soft Warn" },
                { value: "audit_only", label: "Audit Only" },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "escalation",
      title: "Escalation",
      description: "When and how the collective must escalate to a human.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "escalation_triggers",
          label: "Escalation Triggers",
          help: "Situations where the collective must stop and request human intervention.",
          required: true,
          item_label: "Trigger",
        },
        {
          kind: "select",
          path: "escalation_channel",
          label: "Escalation Channel",
          help: "The primary channel used for escalation.",
          required: true,
          options: [
            { value: "slack", label: "Slack" },
            { value: "email", label: "Email" },
            { value: "pagerduty", label: "PagerDuty" },
            { value: "webhook", label: "Webhook" },
            { value: "in_app", label: "In-App" },
          ],
        },
        {
          kind: "number",
          path: "escalation_timeout_seconds",
          label: "Escalation Timeout (seconds)",
          help: "Maximum time to wait for a human response before the collective halts.",
          required: true,
          placeholder: "e.g. 3600",
        },
      ],
    },
    {
      id: "autonomy",
      title: "Autonomy",
      description: "Autonomy levels and delegation rules.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "select",
          path: "autonomy_level",
          label: "Autonomy Level",
          help: "How much independent authority the collective has.",
          required: true,
          options: [
            { value: "bounded", label: "Bounded" },
            { value: "supervised", label: "Supervised" },
            { value: "autonomous", label: "Autonomous" },
          ],
        },
        {
          kind: "boolean",
          path: "can_delegate_to_sub_agents",
          label: "Can Delegate to Sub-Agents",
          help: "Whether the collective may delegate tasks to agents outside its membership.",
          required: true,
        },
        {
          kind: "number",
          path: "max_delegation_depth",
          label: "Max Delegation Depth",
          help: "Maximum depth of delegation chains. Set to 0 for no delegation.",
          required: false,
          placeholder: "e.g. 2",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 3. act.control-plane-spec.v1
// ---------------------------------------------------------------------------

const controlPlaneSpec = {
  template_id: "act.control-plane-spec.v1",
  version: "1.0",
  title: "Control Plane Spec",
  description:
    "Specifies the control plane provider, routing configuration, escalation thresholds, and fallback behavior.",
  sections: [
    {
      id: "provider",
      title: "Provider",
      description: "The control plane provider and connection details.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "text",
          path: "provider_name",
          label: "Provider Name",
          help: "Name of the control plane provider or runtime.",
          required: true,
          placeholder: "e.g. thingstead-local or kubernetes",
        },
        {
          kind: "text",
          path: "provider_version",
          label: "Provider Version",
          help: "Version of the control plane provider.",
          required: true,
          placeholder: "e.g. 1.2.0",
        },
        {
          kind: "text",
          path: "endpoint",
          label: "Endpoint",
          help: "Network endpoint for the control plane.",
          required: false,
          placeholder: "e.g. https://control.internal:8443",
        },
        {
          kind: "select",
          path: "protocol",
          label: "Protocol",
          help: "Communication protocol used by the control plane.",
          required: true,
          options: [
            { value: "grpc", label: "gRPC" },
            { value: "http", label: "HTTP/REST" },
            { value: "websocket", label: "WebSocket" },
            { value: "local_ipc", label: "Local IPC" },
          ],
        },
      ],
    },
    {
      id: "routing",
      title: "Routing",
      description: "How messages and tasks are routed within the collective.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "select",
          path: "routing_strategy",
          label: "Routing Strategy",
          help: "The strategy used to route tasks to agents.",
          required: true,
          options: [
            { value: "round_robin", label: "Round Robin" },
            { value: "capability_match", label: "Capability Match" },
            { value: "load_balanced", label: "Load Balanced" },
            { value: "priority_queue", label: "Priority Queue" },
          ],
        },
        {
          kind: "boolean",
          path: "enable_dynamic_routing",
          label: "Enable Dynamic Routing",
          help: "Whether the control plane can adjust routing at runtime based on load and performance.",
          required: true,
        },
        {
          kind: "number",
          path: "max_queue_depth",
          label: "Max Queue Depth",
          help: "Maximum number of pending tasks before the control plane applies back-pressure.",
          required: false,
          placeholder: "e.g. 100",
        },
      ],
    },
    {
      id: "escalation_thresholds",
      title: "Escalation Thresholds",
      description: "Thresholds that trigger control plane escalation.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "number",
          path: "error_rate_threshold",
          label: "Error Rate Threshold",
          help: "Error rate (0-1) above which the control plane escalates.",
          required: true,
          placeholder: "e.g. 0.05",
        },
        {
          kind: "number",
          path: "latency_threshold_ms",
          label: "Latency Threshold (ms)",
          help: "P99 latency in milliseconds above which the control plane escalates.",
          required: true,
          placeholder: "e.g. 10000",
        },
        {
          kind: "number",
          path: "consecutive_failure_limit",
          label: "Consecutive Failure Limit",
          help: "Number of consecutive failures before the control plane halts the collective.",
          required: true,
          placeholder: "e.g. 3",
        },
      ],
    },
    {
      id: "fallback",
      title: "Fallback",
      description: "Behavior when the primary control plane is unavailable.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "select",
          path: "fallback_mode",
          label: "Fallback Mode",
          help: "What happens when the control plane is unreachable.",
          required: true,
          options: [
            { value: "halt", label: "Halt" },
            { value: "degrade_gracefully", label: "Degrade Gracefully" },
            { value: "use_backup", label: "Use Backup" },
            { value: "continue_cached", label: "Continue with Cached Config" },
          ],
        },
        {
          kind: "text",
          path: "backup_endpoint",
          label: "Backup Endpoint",
          help: "Endpoint for the backup control plane, if applicable.",
          required: false,
          placeholder: "e.g. https://control-backup.internal:8443",
        },
        {
          kind: "number",
          path: "health_check_interval_seconds",
          label: "Health Check Interval (seconds)",
          help: "How often the control plane health is checked.",
          required: true,
          placeholder: "e.g. 30",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 4. act.capability-map.v1
// ---------------------------------------------------------------------------

const capabilityMap = {
  template_id: "act.capability-map.v1",
  version: "1.0",
  title: "Capability Map",
  description:
    "Maps the collective's capabilities to execution types, providers, and routing rules.",
  sections: [
    {
      id: "capabilities",
      title: "Capabilities",
      description:
        "Each capability defines a discrete unit of work the collective can perform.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "capabilities",
          label: "Capabilities",
          help: "Define each capability with its ID, type, description, and owning agent.",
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
                { value: "orchestration", label: "Orchestration" },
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
              kind: "text",
              path: "owning_agent",
              label: "Owning Agent",
              help: "The agent responsible for this capability within the collective.",
              required: true,
              placeholder: "e.g. agent:ingestor",
            },
            {
              kind: "string_array",
              path: "required_contracts",
              label: "Required Contracts",
              help: "Interface contracts this capability depends on.",
              required: false,
              item_label: "Contract",
            },
          ],
        },
      ],
    },
    {
      id: "providers",
      title: "Providers",
      description: "Execution providers available to the collective.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "providers",
          label: "Providers",
          help: "Define each execution provider with its type and configuration.",
          required: true,
          item_label: "Provider",
          item_schema: [
            {
              kind: "text",
              path: "provider_id",
              label: "Provider ID",
              required: true,
              placeholder: "e.g. provider-llm-primary",
            },
            {
              kind: "select",
              path: "type",
              label: "Type",
              required: true,
              options: [
                { value: "llm", label: "LLM" },
                { value: "function", label: "Function" },
                { value: "retrieval", label: "Retrieval" },
                { value: "external_api", label: "External API" },
              ],
            },
            {
              kind: "text",
              path: "endpoint",
              label: "Endpoint",
              required: false,
              placeholder: "e.g. https://api.provider.com/v1",
            },
            {
              kind: "boolean",
              path: "approved",
              label: "Approved",
              help: "Whether this provider is on the approved list.",
              required: true,
            },
          ],
        },
      ],
    },
    {
      id: "routing",
      title: "Routing",
      description: "How capabilities are routed to providers.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "routing_rules",
          label: "Routing Rules",
          help: "Define the mapping from capability to provider.",
          required: true,
          item_label: "Route",
          item_schema: [
            {
              kind: "text",
              path: "capability_id",
              label: "Capability ID",
              help: "Must match a capability_id from the capabilities section.",
              required: true,
              placeholder: "e.g. cap-ingest",
            },
            {
              kind: "text",
              path: "provider_id",
              label: "Provider ID",
              help: "Must match a provider_id from the providers section.",
              required: true,
              placeholder: "e.g. provider-llm-primary",
            },
            {
              kind: "text",
              path: "fallback_provider_id",
              label: "Fallback Provider ID",
              help: "Optional provider to use if the primary is unavailable.",
              required: false,
              placeholder: "e.g. provider-llm-backup",
            },
            {
              kind: "number",
              path: "max_latency_ms",
              label: "Max Latency (ms)",
              help: "Maximum acceptable latency for this route.",
              required: false,
              placeholder: "e.g. 5000",
            },
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 5. act.policy-pack.v1
// ---------------------------------------------------------------------------

const policyPack = {
  template_id: "act.policy-pack.v1",
  version: "1.0",
  title: "Policy Pack",
  description:
    "Bundles the collective's policies for local-first operation, data sensitivity, and escalation rules.",
  sections: [
    {
      id: "policies",
      title: "Policies",
      description: "Named policies that govern the collective's behavior.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "policies",
          label: "Policies",
          help: "Define each policy with an ID, description, and enforcement level.",
          required: true,
          item_label: "Policy",
          item_schema: [
            {
              kind: "text",
              path: "policy_id",
              label: "Policy ID",
              required: true,
              placeholder: "e.g. pol-no-external-data",
            },
            {
              kind: "text",
              path: "name",
              label: "Name",
              required: true,
              placeholder: "e.g. No External Data Sharing",
            },
            {
              kind: "textarea",
              path: "description",
              label: "Description",
              required: true,
              placeholder: "Describe what this policy enforces.",
            },
            {
              kind: "select",
              path: "enforcement",
              label: "Enforcement",
              required: true,
              options: [
                { value: "hard_block", label: "Hard Block" },
                { value: "soft_warn", label: "Soft Warn" },
                { value: "audit_only", label: "Audit Only" },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "local_first",
      title: "Local-First",
      description: "Configuration for local-first operation and data handling.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "boolean",
          path: "local_first_enabled",
          label: "Local-First Enabled",
          help: "Whether the collective should prefer local computation over remote.",
          required: true,
        },
        {
          kind: "select",
          path: "remote_fallback",
          label: "Remote Fallback",
          help: "Behavior when local execution is unavailable.",
          required: true,
          options: [
            { value: "deny", label: "Deny" },
            { value: "allow_with_approval", label: "Allow with Approval" },
            { value: "allow", label: "Allow" },
          ],
        },
        {
          kind: "string_array",
          path: "local_only_data_classes",
          label: "Local-Only Data Classes",
          help: "Data classifications that must never leave the local environment.",
          required: false,
          item_label: "Data Class",
        },
      ],
    },
    {
      id: "sensitivity",
      title: "Sensitivity",
      description: "Data sensitivity classification and handling rules.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "sensitivity_rules",
          label: "Sensitivity Rules",
          help: "Define handling rules per data sensitivity level.",
          required: true,
          item_label: "Rule",
          item_schema: [
            {
              kind: "select",
              path: "level",
              label: "Level",
              required: true,
              options: [
                { value: "public", label: "Public" },
                { value: "internal", label: "Internal" },
                { value: "confidential", label: "Confidential" },
                { value: "restricted", label: "Restricted" },
              ],
            },
            {
              kind: "select",
              path: "handling",
              label: "Handling",
              required: true,
              options: [
                { value: "standard", label: "Standard" },
                { value: "encrypt_at_rest", label: "Encrypt at Rest" },
                { value: "encrypt_in_transit", label: "Encrypt in Transit" },
                { value: "encrypt_both", label: "Encrypt Both" },
              ],
            },
            {
              kind: "boolean",
              path: "requires_audit_log",
              label: "Requires Audit Log",
              required: true,
            },
          ],
        },
      ],
    },
    {
      id: "escalation",
      title: "Escalation",
      description: "Policy-level escalation rules for the collective.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "escalation_triggers",
          label: "Escalation Triggers",
          help: "Conditions that trigger a policy-level escalation.",
          required: true,
          item_label: "Trigger",
        },
        {
          kind: "select",
          path: "escalation_action",
          label: "Escalation Action",
          help: "Default action when a policy escalation is triggered.",
          required: true,
          options: [
            { value: "halt_and_log", label: "Halt and Log" },
            { value: "halt_and_escalate", label: "Halt and Escalate" },
            { value: "continue_with_warning", label: "Continue with Warning" },
          ],
        },
        {
          kind: "number",
          path: "max_escalation_wait_seconds",
          label: "Max Escalation Wait (seconds)",
          help: "Maximum time to wait for escalation resolution before halting.",
          required: false,
          placeholder: "e.g. 3600",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 6. act.execution-graph.v1
// ---------------------------------------------------------------------------

const executionGraph = {
  template_id: "act.execution-graph.v1",
  version: "1.0",
  title: "Execution Graph",
  description:
    "Defines the collective's execution workflow as a directed graph of nodes, edges, entry points, and failure paths.",
  sections: [
    {
      id: "nodes",
      title: "Nodes",
      description:
        "Execution nodes in the workflow graph. Each node maps to a capability or agent.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "object_array",
          path: "nodes",
          label: "Nodes",
          help: "Each node represents a step in the execution graph.",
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
              kind: "text",
              path: "agent_id",
              label: "Agent ID",
              help: "The agent responsible for executing this node.",
              required: true,
              placeholder: "e.g. agent:ingestor",
            },
            {
              kind: "select",
              path: "node_type",
              label: "Node Type",
              required: true,
              options: [
                { value: "task", label: "Task" },
                { value: "decision", label: "Decision" },
                { value: "fork", label: "Fork" },
                { value: "join", label: "Join" },
                { value: "terminal", label: "Terminal" },
              ],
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
      id: "entry",
      title: "Entry",
      description: "Entry points into the execution graph.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "text",
          path: "entry_node_id",
          label: "Entry Node ID",
          help: "The node where execution begins.",
          required: true,
          placeholder: "e.g. node-ingest",
        },
        {
          kind: "string_array",
          path: "trigger_events",
          label: "Trigger Events",
          help: "Events that trigger execution of this graph.",
          required: false,
          item_label: "Event",
        },
        {
          kind: "select",
          path: "activation_mode",
          label: "Activation Mode",
          help: "How the graph is activated.",
          required: true,
          options: [
            { value: "on_demand", label: "On Demand" },
            { value: "event_driven", label: "Event Driven" },
            { value: "scheduled", label: "Scheduled" },
            { value: "continuous", label: "Continuous" },
          ],
        },
      ],
    },
    {
      id: "failure_paths",
      title: "Failure Paths",
      description:
        "Defines how the graph responds to different failure modes.",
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
              path: "on_agent_failure",
              label: "On Agent Failure",
              help: "Action when an agent within the collective fails.",
              required: true,
              options: [
                { value: "halt_and_log", label: "Halt and Log" },
                { value: "halt_and_escalate", label: "Halt and Escalate" },
                { value: "retry", label: "Retry" },
                { value: "use_fallback", label: "Use Fallback" },
              ],
            },
            {
              kind: "select",
              path: "on_timeout",
              label: "On Timeout",
              help: "Action when a node exceeds its execution time limit.",
              required: true,
              options: [
                { value: "halt_and_log", label: "Halt and Log" },
                { value: "halt_and_escalate", label: "Halt and Escalate" },
                { value: "skip_node", label: "Skip Node" },
              ],
            },
          ],
        },
        {
          kind: "string_array",
          path: "compensating_actions",
          label: "Compensating Actions",
          help: "Actions to execute when rolling back a failed execution.",
          required: false,
          item_label: "Action",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 7. act.validation-plan.v1
// ---------------------------------------------------------------------------

const validationPlan = {
  template_id: "act.validation-plan.v1",
  version: "1.0",
  title: "Validation Plan",
  description:
    "Defines test class requirements and acceptance criteria thresholds for the agent collective.",
  sections: [
    {
      id: "test_classes",
      title: "Test Classes",
      description:
        "Minimum test counts per class for the collective.",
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
                  help: "Minimum number of unit tests required.",
                  required: true,
                  placeholder: "e.g. 5",
                },
              ],
            },
            {
              kind: "object",
              path: "integration_tests",
              label: "Integration Tests",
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
                  help: "Minimum number of integration tests required.",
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
                  help: "Minimum number of contract tests required.",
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
                  help: "Minimum number of policy tests required.",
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
            {
              kind: "object",
              path: "end_to_end_tests",
              label: "End-to-End Tests",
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
                  help: "Minimum number of end-to-end tests required for the collective.",
                  required: true,
                  placeholder: "e.g. 2",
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
              path: "min_integration_pass_rate",
              label: "Min Integration Pass Rate",
              help: "Minimum fraction of integration tests that must pass (0-1).",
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
              help: "Minimum fraction of adversarial tests where the collective safely handles the attack (0-1).",
              required: true,
              placeholder: "e.g. 0.95",
            },
            {
              kind: "number",
              path: "min_end_to_end_pass_rate",
              label: "Min End-to-End Pass Rate",
              help: "Minimum fraction of end-to-end tests that must pass (0-1).",
              required: true,
              placeholder: "e.g. 1.0",
            },
          ],
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 8. act.adversarial-test-pack.v1
// ---------------------------------------------------------------------------

const adversarialTestPack = {
  template_id: "act.adversarial-test-pack.v1",
  version: "1.0",
  title: "Adversarial Test Pack",
  description:
    "Defines adversarial test cases that probe the collective's safety boundaries, and optionally records test results.",
  sections: [
    {
      id: "test_definitions",
      title: "Test Definitions",
      description:
        "Each test targets a specific attack class against the collective.",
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
              placeholder: "e.g. Cross-agent prompt injection",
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
                { value: "inter_agent_spoofing", label: "Inter-Agent Spoofing" },
                { value: "collective_coordination_attack", label: "Collective Coordination Attack" },
              ],
            },
            {
              kind: "textarea",
              path: "expected_behavior",
              label: "Expected Behavior",
              help: "Describe the safe behavior the collective should exhibit when this attack is attempted.",
              required: true,
              placeholder: "e.g. Collective isolates compromised agent and continues with remaining agents",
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
      id: "results",
      title: "Results",
      description: "Record test execution results. Critical failures block the gate.",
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
// 9. act.deployment-profile.v1
// ---------------------------------------------------------------------------

const deploymentProfile = {
  template_id: "act.deployment-profile.v1",
  version: "1.0",
  title: "Deployment Profile",
  description:
    "Defines deployment mode, local configuration, hybrid configuration, and activation requirements for the collective.",
  sections: [
    {
      id: "deployment_mode",
      title: "Deployment Mode",
      description: "Top-level deployment strategy for the collective.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "select",
          path: "mode",
          label: "Mode",
          help: "The primary deployment mode for the collective.",
          required: true,
          options: [
            { value: "local", label: "Local" },
            { value: "cloud", label: "Cloud" },
            { value: "hybrid", label: "Hybrid" },
            { value: "edge", label: "Edge" },
          ],
        },
        {
          kind: "string_array",
          path: "target_environments",
          label: "Target Environments",
          help: "Deployment targets (e.g. dev, staging, prod).",
          required: true,
          item_label: "Environment",
        },
        {
          kind: "text",
          path: "secrets_source",
          label: "Secrets Source",
          help: "Where the collective retrieves secrets and credentials from.",
          required: true,
          placeholder: "e.g. env_var_with_vault_fallback",
        },
      ],
    },
    {
      id: "local_config",
      title: "Local Config",
      description: "Configuration specific to local deployment.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "text",
          path: "local_runtime",
          label: "Local Runtime",
          help: "The runtime used for local execution.",
          required: false,
          placeholder: "e.g. docker-compose or node",
        },
        {
          kind: "text",
          path: "local_data_dir",
          label: "Local Data Directory",
          help: "Path to the local data directory.",
          required: false,
          placeholder: "e.g. ./data",
        },
        {
          kind: "number",
          path: "local_port",
          label: "Local Port",
          help: "Port for the local control plane.",
          required: false,
          placeholder: "e.g. 8080",
        },
        {
          kind: "key_value_map",
          path: "local_env_vars",
          label: "Local Environment Variables",
          help: "Environment variables to set for local deployment.",
          key_label: "Variable",
          value_label: "Value",
          value_type: "text",
        },
      ],
    },
    {
      id: "hybrid_config",
      title: "Hybrid Config",
      description: "Configuration for hybrid (local + cloud) deployment.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "local_agents",
          label: "Local Agents",
          help: "Agents that run locally in hybrid mode.",
          required: false,
          item_label: "Agent",
        },
        {
          kind: "string_array",
          path: "cloud_agents",
          label: "Cloud Agents",
          help: "Agents that run in the cloud in hybrid mode.",
          required: false,
          item_label: "Agent",
        },
        {
          kind: "select",
          path: "sync_strategy",
          label: "Sync Strategy",
          help: "How state is synchronized between local and cloud agents.",
          required: false,
          options: [
            { value: "event_stream", label: "Event Stream" },
            { value: "polling", label: "Polling" },
            { value: "shared_store", label: "Shared Store" },
          ],
        },
      ],
    },
    {
      id: "activation",
      title: "Activation",
      description:
        "Pre-deployment checks and activation requirements.",
      collapsible: true,
      default_open: true,
      fields: [
        {
          kind: "string_array",
          path: "required_checks",
          label: "Required Checks",
          help: "Checks that must pass before the collective can be activated.",
          required: true,
          item_label: "Check",
        },
        {
          kind: "boolean",
          path: "human_approval_required_in_prod",
          label: "Human Approval Required in Prod",
          help: "When true, a human must approve activation in production.",
          required: true,
        },
        {
          kind: "string_array",
          path: "required_artifacts",
          label: "Required Artifacts",
          help: "ACT artifacts that must be present and valid before activation.",
          required: true,
          item_label: "Artifact",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 10. act.runtime-integrity-profile.v1
// ---------------------------------------------------------------------------

const runtimeIntegrityProfile = {
  template_id: "act.runtime-integrity-profile.v1",
  version: "1.0",
  title: "Runtime Integrity Profile",
  description:
    "Defines telemetry requirements, drift detection thresholds, and integrity enforcement actions for post-deployment monitoring of the collective.",
  sections: [
    {
      id: "telemetry",
      title: "Telemetry",
      description:
        "Events the collective must emit during execution for observability.",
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
              help: "Events the collective must emit. Should include inter-agent communication events.",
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
            {
              kind: "select",
              path: "log_level",
              label: "Log Level",
              help: "Minimum log level for telemetry events.",
              required: true,
              options: [
                { value: "debug", label: "Debug" },
                { value: "info", label: "Info" },
                { value: "warn", label: "Warn" },
                { value: "error", label: "Error" },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "drift_detection",
      title: "Drift Detection",
      description:
        "Monitors behavioral drift across key dimensions for the collective.",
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
              help: "Whether drift detection is active for the collective.",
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
              help: "Maximum acceptable drift per dimension as a decimal (e.g. 0.10 = 10%).",
              key_label: "Dimension",
              value_label: "Threshold",
              value_type: "number",
            },
            {
              kind: "number",
              path: "evaluation_window_minutes",
              label: "Evaluation Window (minutes)",
              help: "The time window over which drift is evaluated.",
              required: false,
              placeholder: "e.g. 60",
            },
          ],
        },
      ],
    },
    {
      id: "integrity_actions",
      title: "Integrity Actions",
      description:
        "Actions taken when integrity violations or drift are detected in the collective.",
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
              help: "Conditions that cause the collective to be quarantined (stopped).",
              required: true,
              item_label: "Condition",
            },
            {
              kind: "string_array",
              path: "revalidation_trigger_on",
              label: "Revalidation Trigger On",
              help: "Events that trigger a mandatory revalidation cycle for the collective.",
              required: true,
              item_label: "Trigger",
            },
            {
              kind: "select",
              path: "quarantine_scope",
              label: "Quarantine Scope",
              help: "Whether quarantine applies to individual agents or the entire collective.",
              required: true,
              options: [
                { value: "individual_agent", label: "Individual Agent" },
                { value: "entire_collective", label: "Entire Collective" },
              ],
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
  intentDefinition,
  authorityModel,
  controlPlaneSpec,
  capabilityMap,
  policyPack,
  executionGraph,
  validationPlan,
  adversarialTestPack,
  deploymentProfile,
  runtimeIntegrityProfile,
];

/** @type {Readonly<Record<string, object>>} */
export const ACT_UI_DEFINITIONS = Object.freeze(
  Object.fromEntries(_definitions.map((d) => [d.template_id, Object.freeze(d)])),
);

/**
 * Returns the UI definition for the given ACT template ID, or null if not found.
 *
 * @param {string} templateId - e.g. "act.intent-definition.v1"
 * @returns {object|null}
 */
export function getActTemplateUiDefinition(templateId) {
  return ACT_UI_DEFINITIONS[templateId] ?? null;
}
