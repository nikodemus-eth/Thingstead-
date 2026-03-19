# Thingstead+ Data Dictionary & ERD

> Generated 2026-03-19. Covers all persisted and computed entities.

---

## Storage Architecture

Thingstead+ uses **two** storage mechanisms with strict separation:

| Layer | Technology | Purpose | Scope |
|-------|-----------|---------|-------|
| **SQLite KV** | `@sqlite.org/sqlite-wasm` (browser) / `better-sqlite3` (Node) | All application data | In-memory, persisted to IndexedDB |
| **localStorage** | Native Web Storage API | Cross-tab sync flag only | Single key, escape hatch |

### SQLite Schema

```sql
CREATE TABLE IF NOT EXISTS kv   (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
```

### Key Inventory

#### KV Table

| Key Pattern | Multiplicity | Description |
|-------------|-------------|-------------|
| `cpmai-project-{uuid}` | 0..N | Full project document (JSON blob) |
| `cpmai-project-index` | 1 | Project listing + current project pointer |
| `cpmai-settings` | 1 | User preferences |
| `cpmai-signing-keypair-v1` | 1 | ECDSA P-256 signing keypair (JWK) |

#### Meta Table

| Key | Description |
|-----|-------------|
| `migrated_from_localstorage` | ISO8601 timestamp of one-time migration |

#### localStorage (intentionally separate)

| Key | Description | Reason |
|-----|-------------|--------|
| `thingstead:disableLanSync` | `"0"` or `"1"` | Must be readable by BroadcastChannel before SQLite initializes |

---

## Entity-Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                             PROJECT                                 │
│─────────────────────────────────────────────────────────────────────│
│  id (PK, UUID)                                                      │
│  name, created, lastModified, lastSavedFrom                        │
│  governance_mode: "solo"|"team"                                     │
│  project_owner                                                      │
│  plan { id, version }                                               │
│  template_set_profile                                               │
│  policy (embedded GovernancePolicy)                                 │
│  integrity { algorithm, hash, computed_at }                         │
│  signature { algorithm, public_key_jwk, signature_b64url }          │
│  aiAgentPlatform { linkedAgentIds[], advisoryDrafts{} }              │
│  meta { schema_version, rule_engine_version, normalized_at }        │
└───────┬─────────────────────┬─────────────────────┬─────────────────┘
        │                     │                     │
        │ 1:N                 │ 1:N                 │ 1:N
        ▼                     ▼                     ▼
┌───────────────┐   ┌─────────────────┐   ┌─────────────────┐
│    PHASE      │   │  LEDGER_ENTRY   │   │   AUDIT_EVENT   │
│───────────────│   │─────────────────│   │─────────────────│
│ id (PK)       │   │ sequence (PK)   │   │ id (PK, UUID)   │
│ name          │   │ type            │   │ at (ISO8601)     │
│ description   │   │ payload {}      │   │ actor_id         │
│ goNoGoDecision│   │ timestamp       │   │ type             │
│  .status      │   │ actor_id        │   │ phase_id         │
│  .decidedAt   │   │ prev_hash       │   │ artifact_id      │
│  .notes       │   │ hash            │   │ rationale?       │
│  .attestation │   │ track?          │   └─────────────────┘
│   _type       │   │ signature?      │
└───────┬───────┘   └─────────────────┘
        │
        │ 1:N
        ▼
┌───────────────────┐
│    ARTIFACT       │
│───────────────────│
│ id (PK, UUID)     │
│ name              │
│ phase_id (FK)     │
│ template_id?      │
│ template_version? │
│ category          │
│ isGateBlocking    │
│ field_values {}   │
│ waiver? {         │
│   waived, rationale│
│   waived_at,      │
│   waived_by }     │
│ assigned_to?      │
│ notes?            │
└───────┬───────────┘
        │
        │ 1:N
        ▼
┌───────────────────┐        ┌──────────────────────┐
│    COMMENT        │        │    GATE_PROOF        │
│───────────────────│        │──────────────────────│
│ id (PK, UUID)     │        │ phaseId              │
│ comment_type      │        │ decision: "go"|"no-go"│
│ content           │        │ notes                │
│ status            │        │ actorId              │
│ created_at        │        │ evaluatedAt          │
│ created_by        │        │ artifactCount        │
│ resolved_at?      │        │ gateBlockingCount    │
│ resolved_by?      │        │ waivedCount          │
└───────────────────┘        │ completedCount       │
                             │ artifacts[]          │
                             │ proofHash (SHA-256)  │
                             └──────────────────────┘
                                      │
                                      │ bound via
                                      ▼
                             LEDGER_ENTRY.payload.proof_hash
```

### Relationship Summary

| From | To | Cardinality | Mechanism |
|------|----|-------------|-----------|
| Project → Phase | 1:N | `project.phases[]` array | Ordered by plan definition |
| Phase → Artifact | 1:N | `phase.artifacts[]` array | Within phase |
| Artifact → Comment | 1:N | `artifact.comments[]` array | Ordered chronologically |
| Artifact → Template | N:1 | `artifact.template_id` | Lookup via template registry |
| Project → LedgerEntry | 1:N | `project.ledger[]` array | Hash-chained, append-only |
| Project → AuditEvent | 1:N | `project.audit_log[]` array | Mirrors ledger for UX |
| Project → Policy | 1:1 | `project.policy` embedded | Governance constraints |
| GateProof → LedgerEntry | 0:1 | `payload.proof_hash` | Evidence binding |

---

## Entity Definitions

### Project

The root entity. Stored as a single JSON blob at `cpmai-project-{id}`.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | UUID | ✓ | Unique project identifier |
| `name` | string | ✓ | User-facing project name |
| `created` | ISO8601 | | Creation timestamp |
| `lastModified` | ISO8601 | | Last modification timestamp |
| `lastSavedFrom` | string | | Device identifier for LAN sync |
| `governance_mode` | `"solo"` \| `"team"` | ✓ | Governance track |
| `project_owner` | string | ✓ | Actor identifier (e.g., `"owner:{device}"`) |
| `plan` | `{ id, version? }` | ✓ | Governance plan binding |
| `plan_id` | string | | Legacy alias of `plan.id` |
| `template_set_profile` | string | ✓ | `"minimum-compliance"` \| `"standard"` |
| `phases` | Phase[] | ✓ | Ordered list of phases (6-8 depending on plan) |
| `ledger` | LedgerEntry[] | ✓ | Append-only hash chain |
| `audit_log` | AuditEvent[] | ✓ | User-facing event log |
| `policy` | GovernancePolicy | ✓ | Embedded governance constraints |
| `aiAgentPlatform` | AIAgentPlatformState | | Agent integration state |
| `integrity` | IntegrityRecord | | SHA-256 hash of canonical project |
| `signature` | SignatureRecord | | ECDSA P-256 signature |
| `meta` | SchemaMeta | ✓ | Schema version, normalization info |

### Phase

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string \| number | ✓ | Phase identifier within project |
| `name` | string | ✓ | Phase display name |
| `description` | string | | Phase purpose |
| `goNoGoDecision` | GoNoGoDecision | ✓ | Gate decision state |
| `artifacts` | Artifact[] | ✓ | Artifacts within this phase |

### GoNoGoDecision

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `status` | `"pending"` \| `"go"` \| `"no-go"` | ✓ | Current decision |
| `decidedAt` | ISO8601 \| null | | When decision was made |
| `notes` | string | ✓ | Decision rationale |
| `attestation_type` | `"solo_attestation"` \| `"team_decision"` | ✓ | Who can decide |

### Artifact

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | UUID | ✓ | Artifact identifier |
| `name` | string | ✓ | Display name |
| `phase_id` | string \| number | ✓ | Parent phase reference |
| `template_id` | string | | Hash-based template binding |
| `template_version` | string | | Template version |
| `category` | `"core"` \| `"conditional"` \| `"supplemental"` | ✓ | Artifact classification |
| `isGateBlocking` | boolean | ✓ | Whether this blocks gate progression |
| `field_values` | `{ [fieldId]: any }` | | Template field data |
| `waiver` | WaiverRecord \| null | | Waiver state |
| `assigned_to` | string | | Actor assignment |
| `notes` | string | | Freeform notes |
| `comments` | Comment[] | | Discussion thread |
| `rationale_policy` | RationalePolicy \| undefined | | Governed rationale requirements (from template data) |

### RationalePolicy

Per-artifact rationale governance. Set on artifacts via template data during project build.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `required` | boolean | ✓ | Whether rationale must be non-empty |
| `min_length` | number | ✓ | Minimum non-whitespace characters |
| `required_for_gate_blocking` | boolean | ✓ | Whether this policy affects gate readiness |
| `quality_mode` | `"basic"` \| `"strict"` | ✓ | Validation strictness level |

**Basic mode**: non-empty, minimum length, not only whitespace, not heading-only.
**Strict mode**: basic + placeholder blacklist rejection (`n/a`, `tbd`, `todo`, `none`, `same as above`, `ok`, `because needed`, `required`).

### WaiverRecord

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `waived` | boolean | ✓ | Whether artifact is waived |
| `rationale` | string | ✓ | Justification (min 20 non-whitespace chars) |
| `waived_at` | ISO8601 \| null | | When waiver was applied |
| `waived_by` | string | | Actor who applied waiver |

### Comment

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | UUID | ✓ | Comment identifier |
| `comment_type` | `"advisory"` \| `"self-critique"` \| `"future-review"` | ✓ | Comment classification |
| `content` | string | ✓ | Comment body |
| `status` | `"open"` \| `"resolved"` | ✓ | Resolution state |
| `created_at` | ISO8601 | ✓ | Creation timestamp |
| `created_by` | string | ✓ | Actor identifier |
| `resolved_at` | ISO8601 \| null | | Resolution timestamp |
| `resolved_by` | string \| null | | Resolving actor |

### LedgerEntry (append-only, hash-chained)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `sequence` | number | ✓ | Gapless monotonic index (starts at 0) |
| `type` | LedgerEventType | ✓ | Event classification |
| `payload` | object | ✓ | Event-specific data |
| `timestamp` | ISO8601 | ✓ | Never precedes previous entry |
| `actor_id` | string | ✓ | Actor who created entry |
| `prev_hash` | hex string | ✓ | SHA-256 of previous entry (or GENESIS_HASH) |
| `hash` | hex string | ✓ | SHA-256 of this entry |
| `track` | string | | Governance track identifier |
| `signature` | SignatureRecord | | Optional ECDSA signature |

### Ledger Event Types

| Type | Payload |
|------|---------|
| `PROJECT_CREATED` | Initial project metadata |
| `PROJECT_IMPORTED` | Import source info |
| `GATE_DECIDED` | `{ phaseId, decision, proof_hash }` |
| `ARTIFACT_COMPLETED` | `{ artifactId, phaseId }` |
| `PHASE_UNLOCKED` | `{ phaseId }` |
| `WAIVER_APPLIED` | `{ artifactId, phaseId, rationale }` |
| `WAIVER_REMOVED` | `{ artifactId, phaseId }` |
| `POLICY_CHANGED` | `{ version, changes }` |
| `OVERRIDE_ATTEMPTED` | `{ type, blocked }` |

### GovernancePolicy

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `version` | number | 1 | Policy version (incremented on change) |
| `waiver.rationale_min_length` | number | 20 | Minimum non-whitespace chars |
| `waiver.friction.{category}.rationale_min_length` | number | varies | Per-category overrides |
| `waiver.max_per_phase` | number \| null | null | Max waivers per phase |
| `gate.solo_attestation_min_length` | number | 30 | Minimum attestation length |
| `gate.allow_no_go_continue` | boolean | true | Allow continuation after no-go |
| `artifact.non_templated_completion_min_length` | number | 20 | Min length for freeform completion |
| `governance.allowed_modes` | string[] | `["solo","team"]` | Available governance modes |
| `history.max_snapshots` | number | 5 | Undo buffer depth |

### SigningKeypair (`cpmai-signing-keypair-v1`)

| Field | Type | Description |
|-------|------|-------------|
| `v` | `1` | Schema version |
| `created_at` | ISO8601 | Keypair generation time |
| `privateJwk` | JWK | ECDSA P-256 private key |
| `publicJwk` | JWK | ECDSA P-256 public key |

### Project Index (`cpmai-project-index`)

| Field | Type | Description |
|-------|------|-------------|
| `projects` | `{ [id]: { id, name } }` | Map of project metadata |
| `currentProjectId` | string \| null | Active project |

---

## Computed State (never persisted)

| Concept | Values | Computed From |
|---------|--------|---------------|
| Phase state | `"locked"` \| `"ready"` \| `"decided"` | Gate-blocking artifact completion |
| Artifact status | `"not-started"` \| `"in-progress"` \| `"complete"` \| `"waived"` | `field_values` + `waiver` |
| Template binding | `"verified"` \| `"unverified"` \| `"mismatch"` \| ... | `template_id` vs registry |
| Storage usage | `{ usedBytes, usagePercent, isWarning, isCritical }` | SQLite query on kv table |
| Rationale guidance | `{ why, goodLooksLike, gateText }` | `getRationaleGuidance(templateId, sectionId)` with AAT overrides → baseline fallback |

---

## Plan Definitions

Registered in `src/plans/loader.js`. Each plan has a `definition.json`:

| Plan ID | Phases | Gate Model | Description |
|---------|--------|------------|-------------|
| `cpmai` | 6 | Sequential | CPMAI AI project methodology |
| `aipo-governance` | 8 (P0-P7) | Sequential | AIPO document lifecycle with 39 artifacts |
| `pmi-waterfall` | 8 (W1-W8) | Sequential | PMI waterfall with 32 artifacts |
| `pmi-agile` | 8 (A1-A8) | Iterative | PMI agile with sprint loops (phases 2-4) |
| `aat` | 7 (T1-T7) | Sequential | Agent Automation Track with 11 governance artifacts |

### AAT Plan Details

The Agent Automation Track governs AI agent development through 7 phases:

| Phase | Code | Name | Artifacts | Gate Checks |
|-------|------|------|-----------|-------------|
| T1 | T1 | Agent Charter | Agent Charter, Policy Card | Mission/authority validation, tool allow/deny overlap |
| T2 | T2 | Context Surface | Context Surface | Source/modality validation, token limits |
| T3 | T3 | Interface Contracts | Interface Contract | Schema presence, rejection enforcement |
| T4 | T4 | Capability Mapping | Capability Map, Inference Routing | Route coverage, denied tool cross-check, reasoning routing |
| T5 | T5 | Agent Validation | Validation Plan, Adversarial Test Pack | Test minimums, critical failure blocking |
| T6 | T6 | Orchestration | Orchestration Graph, Deployment Profile | Node presence, identity binding, prod attestation, memory policy |
| T7 | T7 | Runtime Integrity | Runtime Integrity Profile | Telemetry, drift detection, integrity actions |

### AAT Template IDs

| Template ID | Phase | Category | Gate-Blocking |
|-------------|-------|----------|---------------|
| `aat.agent-charter.v1` | T1 | core | ✓ |
| `aat.policy-card.v1` | T1 | core | ✓ |
| `aat.context-surface.v1` | T2 | core | ✓ |
| `aat.interface-contract.v1` | T3 | core | ✓ |
| `aat.capability-map.v1` | T4 | core | ✓ |
| `aat.inference-routing.v1` | T4 | core | ✓ |
| `aat.validation-plan.v1` | T5 | core | ✓ |
| `aat.adversarial-test-pack.v1` | T5 | core | ✓ |
| `aat.orchestration-graph.v1` | T6 | core | ✓ |
| `aat.deployment-profile.v1` | T6 | core | ✓ |
| `aat.runtime-integrity-profile.v1` | T7 | core | ✓ |

### AAT Governance Track

| Property | Value |
|----------|-------|
| Track name | `AGENT_AUTOMATION` |
| Gate mode | Sequential |
| Change control | Formal CCB |
| Gate enforcement | Strict |
| No-go continuation | Blocked |
| Core waiver minimum | 80 chars |
| Conditional waiver minimum | 40 chars |

### AAT Policy Extension (`policy.aat`)

| Field | Type | Description |
|-------|------|-------------|
| `pattern_type` | `"automation"` \| `"skill"` \| `"agent"` \| `"agentic_workflow"` | Agent classification |
| `require_policy_card` | boolean | Enforce Policy Card artifact |
| `require_inference_routes` | boolean | Enforce routing for reasoning capabilities |
| `require_adversarial_tests` | boolean | Enforce adversarial test pack |
| `require_runtime_integrity` | boolean | Enforce runtime integrity profile |
| `prod_requires_human_attestation` | boolean | Require human approval for production |
| `allow_persistent_memory` | boolean | Whether persistent state model is allowed |

---

## Persistence Flow

```
  ┌─────────────┐     kvSet/kvGet     ┌──────────────┐    debounced    ┌────────────┐
  │  React App  │ ◄─────────────────► │  SQLite      │ ──────────────► │ IndexedDB  │
  │  (storage.  │     synchronous     │  in-memory   │   2s flush     │ (thingstead │
  │   js API)   │                     │  (WASM/Node) │                │  -storage)  │
  └─────────────┘                     └──────────────┘                └────────────┘
                                              ▲
                                              │ restore on
                                              │ initDb()
                                              │
                                      ┌───────┴───────┐
                                      │ IndexedDB     │
                                      │ (if exists)   │
                                      └───────────────┘
```

### Lifecycle
1. **App start**: `initDb()` loads WASM, restores from IndexedDB if available
2. **Migration**: First run copies `cpmai-*` keys from localStorage → SQLite, deletes originals
3. **Runtime**: All reads/writes go through synchronous `kvGet`/`kvSet`
4. **Flush**: Every write schedules a 2-second debounced `persistToIndexedDB()`
5. **Shutdown**: `beforeunload` triggers a final best-effort flush
