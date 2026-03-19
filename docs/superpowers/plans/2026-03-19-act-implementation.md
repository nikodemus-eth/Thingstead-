# Agent Control Track (ACT) Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add ACT as a selectable plan in Thingstead — a 7-phase, dual-layer cognition governance track with 10 gate-blocking artifacts, layer-enforced gate checks, and graph connectivity validation.

**Architecture:** Follows AAT integration pattern exactly. Plan definition JSON → template data JSON → builder via `buildProjectFromTemplate` → gate checks in `actGateChecks.js` → loader registration → UI definitions → seed project. ACT's distinguishing feature is layer enforcement in gate checks (decision nodes must be control-layer only) and BFS graph connectivity validation.

**Tech Stack:** React + Vite, vitest, JSON template data, pure JS kernel functions.

**Spec:** `docs/superpowers/specs/2026-03-19-act-design.md`

---

## File Map

### New Files
| File | Responsibility |
|------|---------------|
| `src/plans/act/definition.json` | Plan metadata: 7 phases (0-indexed), codes T0–T6 |
| `src/data/act-template.json` | Template data: 10 artifacts with fields, rationale_policy, colors |
| `src/plans/act/index.js` | Builder: `buildNewActProject()` via `buildProjectFromTemplate` |
| `src/kernel/actGateChecks.js` | CTL semantic checks: `PHASE_CHECKERS` map, cross-phase validation, BFS |
| `src/plans/act/ui-definitions.js` | Frozen UI field metadata for ArtifactEditor guided steps |
| `src/plans/act/seeds/local-first-routing-agent.seed.js` | Seed factory: realistic project passing all gates |
| `src/kernel/actGateChecks.test.js` | Happy-path gate check tests |
| `src/kernel/actGateChecks.redteam.test.js` | Adversarial gate check tests |
| `src/plans/act/act.test.js` | Builder, loader, seed integration tests |

### Modified Files
| File | Change |
|------|--------|
| `src/kernel/governanceTracks.js` | Add `AGENT_CONTROL: "AGENT_CONTROL"` to `GovernanceTrack` |
| `src/kernel/trackPolicies.js` | Add `AGENT_CONTROL` track config with ACT policy overrides |
| `src/plans/loader.js` | Register ACT definition + `buildNewActProject` |
| `src/kernel/gateEvaluator.js` | Add `project.plan?.id === "act"` dispatch to `runActPhaseChecks` |
| `src/utils/rationaleGuidance.js` | Add ACT section-specific guidance entries |
| `server/server.mjs` | Add `"act"` to `SERVER_PLAN_TEMPLATES` |

---

## Chunk 1: Foundation (Plan + Template + Builder)

### Task 1: Create plan definition

**Files:**
- Create: `src/plans/act/definition.json`

- [ ] **Step 1: Create the plan definition JSON**

```json
{
  "id": "act",
  "name": "Agent Control Track",
  "version": "0.1.0",
  "gateModel": "sequential",
  "phases": [
    { "id": 0, "name": "Intent Definition", "code": "T0" },
    { "id": 1, "name": "Control Plane Design", "code": "T1" },
    { "id": 2, "name": "Capability Mapping", "code": "T2" },
    { "id": 3, "name": "Policy & Governance Binding", "code": "T3" },
    { "id": 4, "name": "Execution Graph", "code": "T4" },
    { "id": 5, "name": "Validation", "code": "T5" },
    { "id": 6, "name": "Deployment", "code": "T6" }
  ]
}
```

- [ ] **Step 2: Commit**

```bash
git add src/plans/act/definition.json
git commit -m "feat(act): add plan definition (7 phases, 0-indexed T0–T6)"
```

### Task 2: Create template data

**Files:**
- Create: `src/data/act-template.json`
- Reference: `src/data/aat-template.json` (follow structure exactly)

- [ ] **Step 1: Create act-template.json**

Must contain 7 phases with 10 artifacts total. Each artifact has:
- `name`, `category: "core"`, `isGateBlocking: true`
- `templateSlug` (e.g., `"act.intent-definition.v1"`)
- `rationale_policy` (strict for authority-model, policy-pack, validation-plan, deployment-profile, runtime-integrity-profile; basic for all others)
- `fields` array with `fieldId`, `label`, `type`, `required`
- Phase colors following the dark-theme palette pattern from AAT

Artifacts per phase (from spec):

| Phase | Artifacts |
|-------|-----------|
| T0 (id:0) | `act.intent-definition.v1`, `act.authority-model.v1` |
| T1 (id:1) | `act.control-plane-spec.v1` |
| T2 (id:2) | `act.capability-map.v1` |
| T3 (id:3) | `act.policy-pack.v1` |
| T4 (id:4) | `act.execution-graph.v1` |
| T5 (id:5) | `act.validation-plan.v1`, `act.adversarial-test-pack.v1` |
| T6 (id:6) | `act.deployment-profile.v1`, `act.runtime-integrity-profile.v1` |

Field definitions from spec Section "Template Field Schemas". Every `required: true` field in the spec must have `"required": true` in the template JSON. Object fields use `type: "object"`, arrays use `type: "array"`.

- [ ] **Step 2: Commit**

```bash
git add src/data/act-template.json
git commit -m "feat(act): add template data (10 artifacts, fields, rationale_policy)"
```

### Task 3: Add AGENT_CONTROL governance track

**Files:**
- Modify: `src/kernel/governanceTracks.js` (add enum value)
- Modify: `src/kernel/trackPolicies.js` (add track config)

- [ ] **Step 1: Add track to governanceTracks.js**

In `GovernanceTrack`, add after `AGENT_AUTOMATION`:
```js
AGENT_CONTROL: "AGENT_CONTROL",
```

- [ ] **Step 2: Add track config to trackPolicies.js**

Add after `AGENT_AUTOMATION` entry in `TRACK_CONFIGS`:
```js
[GovernanceTrack.AGENT_CONTROL]: Object.freeze({
  gateMode: GateMode.SEQUENTIAL,
  changeControlMode: ChangeControlMode.FORMAL_CCB,
  baselineLocking: false,
  gateEnforcementLevel: GateEnforcementLevel.STRICT,
  iterativePhaseIds: null,
  policyOverrides: Object.freeze({
    gate: Object.freeze({ allow_no_go_continue: false }),
    waiver: Object.freeze({
      friction: Object.freeze({
        supplemental: Object.freeze({ rationale_min_length: 20 }),
        conditional: Object.freeze({ rationale_min_length: 40 }),
        core: Object.freeze({ rationale_min_length: 80 }),
      }),
    }),
    act: Object.freeze({
      pattern_type: "agent_control",
      require_authority_model: true,
      require_policy_pack: true,
      require_adversarial_tests: true,
      require_runtime_integrity: true,
      require_local_first_policy: true,
      prod_requires_human_attestation: true,
    }),
  }),
}),
```

- [ ] **Step 3: Run tests**

```bash
npx vitest run src/kernel
```

Expected: All existing kernel tests still pass.

- [ ] **Step 4: Commit**

```bash
git add src/kernel/governanceTracks.js src/kernel/trackPolicies.js
git commit -m "feat(act): add AGENT_CONTROL governance track and policy config"
```

### Task 4: Create builder and register in loader

**Files:**
- Create: `src/plans/act/index.js`
- Modify: `src/plans/loader.js`

- [ ] **Step 1: Create builder**

```js
import actPlan from "../../data/act-template.json";
import { GovernanceTrack } from "../../kernel/governanceTracks.js";
import { buildProjectFromTemplate } from "../buildUtils.js";

export const ACT_PLAN_ID = "act";
export const ACT_PLAN_VERSION = "0.1.0";

export function buildNewActProject(name, deviceId, governanceMode = "team") {
  return buildProjectFromTemplate({
    template: actPlan,
    planId: ACT_PLAN_ID,
    planVersion: ACT_PLAN_VERSION,
    track: GovernanceTrack.AGENT_CONTROL,
    name,
    deviceId,
    governanceMode,
    phaseExtras: (phase) => ({ code: phase.code || `T${phase.id}` }),
  });
}
```

- [ ] **Step 2: Register in loader.js**

Add import:
```js
import actDef from "./act/definition.json";
```

Add to `PLAN_DEFINITIONS`:
```js
act: actDef,
```

- [ ] **Step 3: Write builder test**

Create `src/plans/act/act.test.js`:

```js
import { describe, it, expect } from "vitest";
import { buildNewActProject, ACT_PLAN_ID } from "./index.js";
import { loadPlanDefinition, getRegisteredPlanIds } from "../loader.js";

describe("ACT plan", () => {
  it("is registered in loader", () => {
    expect(getRegisteredPlanIds()).toContain("act");
    const def = loadPlanDefinition("act");
    expect(def.id).toBe("act");
    expect(def.phases).toHaveLength(7);
  });

  it("builds a project with correct structure", () => {
    const project = buildNewActProject("Test Agent", "device1");
    expect(project.plan.id).toBe("act");
    expect(project.track).toBe("AGENT_CONTROL");
    expect(project.phases).toHaveLength(7);
    // 10 total artifacts across 7 phases
    const totalArtifacts = project.phases.reduce((sum, p) => sum + p.artifacts.length, 0);
    expect(totalArtifacts).toBe(10);
  });

  it("all artifacts are core and gate-blocking", () => {
    const project = buildNewActProject("Test", "d1");
    for (const phase of project.phases) {
      for (const artifact of phase.artifacts) {
        expect(artifact.category).toBe("core");
        expect(artifact.isGateBlocking).toBe(true);
      }
    }
  });

  it("assigns rationale_policy to all artifacts", () => {
    const project = buildNewActProject("Test", "d1");
    for (const phase of project.phases) {
      for (const artifact of phase.artifacts) {
        expect(artifact.rationale_policy).toBeDefined();
        expect(artifact.rationale_policy.required).toBe(true);
      }
    }
  });

  it("phases are 0-indexed (T0–T6)", () => {
    const project = buildNewActProject("Test", "d1");
    const ids = project.phases.map((p) => p.id);
    expect(ids).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run src/plans/act/act.test.js
```

Expected: 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/plans/act/index.js src/plans/loader.js src/plans/act/act.test.js
git commit -m "feat(act): add builder, register plan in loader, add builder tests"
```

---

## Chunk 2: Gate Checks (CTL)

### Task 5: Create actGateChecks.js with T0–T3 checks

**Files:**
- Create: `src/kernel/actGateChecks.js`
- Create: `src/kernel/actGateChecks.test.js`

- [ ] **Step 1: Create actGateChecks.js with helpers and T0–T3**

Follow `aatGateChecks.js` pattern:
- Export `ACT_PHASE_REQUIREMENTS` frozen map (phase ID → template_id array)
- Export `runActPhaseChecks(phase, project)` — looks up phase ID in `PHASE_CHECKERS`, returns `string[]`
- `getFieldValues(phase, templateId)` helper — same as AAT
- `checkT0(phase, _project)` — validates intent-definition + authority-model per spec
- `checkT1(phase, project)` — validates control-plane-spec, cross-phase reads T0
- `checkT2(phase, project)` — validates capability-map, cross-phase reads T3
- `checkT3(phase, project)` — validates policy-pack, cross-phase reads T0

Key logic for T0:
```js
if (intent.sovereignty_requirements?.offline_capable === true) {
  if (authority.max_autonomy_level === "advisory") {
    errors.push("offline_capable agents cannot have advisory autonomy level.");
  }
}
```

Key logic for T4 BFS will be in Task 6.

- [ ] **Step 2: Write happy-path tests for T0–T3**

In `actGateChecks.test.js`, create a `makeSeedProject()` helper that builds a project with valid field_values for all 10 artifacts (this becomes the seed data pattern for Task 9). Test each phase checker individually:

```js
describe("checkT0", () => {
  it("passes with valid intent + authority", () => { ... });
  it("fails when agent_purpose is empty", () => { ... });
  it("fails when restricted_actions is empty", () => { ... });
  it("fails when offline_capable + advisory", () => { ... });
});
```

~12 tests for T0–T3.

- [ ] **Step 3: Run tests**

```bash
npx vitest run src/kernel/actGateChecks.test.js
```

Expected: ~12 tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/kernel/actGateChecks.js src/kernel/actGateChecks.test.js
git commit -m "feat(act): add gate checks T0–T3 with happy-path tests"
```

### Task 6: Add T4–T6 gate checks with BFS graph connectivity

**Files:**
- Modify: `src/kernel/actGateChecks.js`
- Modify: `src/kernel/actGateChecks.test.js`

- [ ] **Step 1: Implement checkT4 with BFS**

Add `checkT4(phase, project)`:
- Validate entry_point, edges, node references
- Decision nodes must have `layer: "control"`
- At least one failure node
- **BFS from entry_point:** Build adjacency list from edges, BFS from entry_point, check if all node_ids are visited. Unreachable nodes → error.

```js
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
```

- [ ] **Step 2: Implement checkT5 and checkT6**

`checkT5(phase, project)`: test class minimums, sensitivity_guard cross-check with T3, critical test failures block.

`checkT6(phase, project)`: deployment_mode vs sovereignty, config requirements, activation_gate, drift_detection, runtime policy dimension matching with T3.

- [ ] **Step 3: Add PHASE_CHECKERS entries for T4–T6**

```js
const PHASE_CHECKERS = {
  0: checkT0, 1: checkT1, 2: checkT2, 3: checkT3,
  4: checkT4, 5: checkT5, 6: checkT6,
};
```

- [ ] **Step 4: Write tests for T4–T6**

~10 tests covering:
- T4: valid graph passes, orphan node detected, decision node on capability layer rejected, invalid entry_point
- T5: valid plan passes, zero minimums rejected, critical test failure blocks
- T6: valid deployment passes, cloud + offline rejected, missing drift_detection fails

- [ ] **Step 5: Run all gate check tests**

```bash
npx vitest run src/kernel/actGateChecks.test.js
```

Expected: ~22 tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/kernel/actGateChecks.js src/kernel/actGateChecks.test.js
git commit -m "feat(act): add gate checks T4–T6 with BFS graph connectivity"
```

### Task 7: Wire gate checks into gateEvaluator

**Files:**
- Modify: `src/kernel/gateEvaluator.js`

- [ ] **Step 1: Add ACT dispatch**

Add import:
```js
import { runActPhaseChecks } from "./actGateChecks.js";
```

After the AAT check block (line ~60), add:
```js
if (project?.plan?.id === "act") {
  const ctlErrors = runActPhaseChecks(phase, project);
  if (ctlErrors.length > 0) return false;
}
```

- [ ] **Step 2: Run full kernel tests**

```bash
npx vitest run src/kernel
```

Expected: All kernel tests pass, no regressions.

- [ ] **Step 3: Commit**

```bash
git add src/kernel/gateEvaluator.js
git commit -m "feat(act): wire gate checks into gateEvaluator (plan.id dispatch)"
```

---

## Chunk 3: Red Team Tests

### Task 8: Adversarial gate check tests

**Files:**
- Create: `src/kernel/actGateChecks.redteam.test.js`

- [ ] **Step 1: Write adversarial tests**

~35 tests across these categories:

**Layer bypass (~8 tests):**
- Decision node with `layer: "capability"` → error
- Control node referencing LLM provider → error
- Execution node with `layer: "control"` referencing LLM → error
- Missing `layer` field on node → error

**Graph integrity (~8 tests):**
- Orphan node not reachable from entry_point → error
- Cycle in graph (still valid if all reachable) → passes
- Empty nodes array → error
- Empty edges array → error (entry_point has no paths)
- entry_point referencing non-existent node → error
- Edge referencing non-existent from_node or to_node → error

**Threshold bypass (~5 tests):**
- complexity_threshold = 0 → error (must be exclusive)
- complexity_threshold = 1 → error
- sensitivity_threshold = -0.1 → error
- complexity_threshold = 1.5 → error
- Non-numeric threshold → error

**Cross-phase contradictions (~8 tests):**
- T0 offline_capable + T6 cloud deployment → error
- T0 local_first + T1 no SLM routing → error
- T0 local_first + T3 missing LOCAL_FIRST policy → error
- T3 sensitivity_guard + T5 no policy_bypass test → error
- T2 high-sensitivity capability + T3 local_only + LLM provider → error
- T3 runtime policy + T6 missing drift dimension → error

**Policy manipulation (~6 tests):**
- Duplicate policy_id in policies array → error
- Missing ESCALATION_CONTROL → error
- Empty policies array → error
- Policy with unknown enforcement_point → still passes (forward-compatible)

**Baseline sanity (1 test):**
- Full valid seed project → all 7 phases pass with zero errors

- [ ] **Step 2: Run red team tests**

```bash
npx vitest run src/kernel/actGateChecks.redteam.test.js
```

Expected: All ~35 tests pass.

- [ ] **Step 3: Commit**

```bash
git add src/kernel/actGateChecks.redteam.test.js
git commit -m "test(act): add adversarial gate check tests (~35 red team scenarios)"
```

---

## Chunk 4: UI, Guidance, Seed, Server

### Task 9: Create seed project

**Files:**
- Create: `src/plans/act/seeds/local-first-routing-agent.seed.js`
- Modify: `src/plans/act/act.test.js` (add seed test)

- [ ] **Step 1: Create seed factory**

```js
import { buildNewActProject } from "../index.js";

export function createLocalFirstRoutingAgentSeed() {
  const project = buildNewActProject("Local-First Routing Agent", "seed-device", "team");
  // Layer field_values on all artifacts...
  // T0: intent + authority with offline_capable: true, local_first: true
  // T1: routing_rules with SLM routing, thresholds 0.65/0.7
  // T2: capabilities with SLM + LLM bindings
  // T3: policies including LOCAL_FIRST, ESCALATION_CONTROL, SENSITIVITY_GUARD
  // T4: execution graph with decision(control) + execution(capability) + failure nodes
  // T5: validation plan + adversarial tests including policy_bypass
  // T6: local_only deployment, drift_detection enabled
  return project;
}
```

Populate realistic field_values for all 10 artifacts that pass every gate check. Use the `makeSeedProject` helper from Task 5 tests as the base.

- [ ] **Step 2: Add seed validation test**

In `act.test.js`, add:
```js
import { createLocalFirstRoutingAgentSeed } from "./seeds/local-first-routing-agent.seed.js";
import { runActPhaseChecks } from "../../kernel/actGateChecks.js";

it("seed passes all gate checks", () => {
  const project = createLocalFirstRoutingAgentSeed();
  for (const phase of project.phases) {
    const errors = runActPhaseChecks(phase, project);
    expect(errors).toEqual([]);
  }
});
```

- [ ] **Step 3: Run tests**

```bash
npx vitest run src/plans/act/act.test.js
```

Expected: 6 tests pass (5 builder + 1 seed).

- [ ] **Step 4: Commit**

```bash
git add src/plans/act/seeds/local-first-routing-agent.seed.js src/plans/act/act.test.js
git commit -m "feat(act): add seed project (local-first routing agent)"
```

### Task 10: Create UI definitions

**Files:**
- Create: `src/plans/act/ui-definitions.js`

- [ ] **Step 1: Create frozen UI definition map**

Follow AAT pattern (`src/plans/aat/ui-definitions.js`). Exports:
- `ACT_UI_DEFINITIONS` — frozen map keyed by template_id
- `getActTemplateUiDefinition(templateId)` — returns definition or null

All 10 templates defined with sections matching the field schemas from spec. Use underscore convention for section IDs (not hyphens).

- [ ] **Step 2: Commit**

```bash
git add src/plans/act/ui-definitions.js
git commit -m "feat(act): add UI field definitions for all 10 templates"
```

### Task 11: Add rationale guidance

**Files:**
- Modify: `src/utils/rationaleGuidance.js`

- [ ] **Step 1: Add ACT section guidance entries**

Add entries for all 10 `act.*` template IDs with section-specific guidance. High-risk sections (authority_model, policy_pack, execution_graph nodes, deployment activation, drift_detection) get governance-specific language connecting rationale quality to GO/NO-GO decisions.

Each entry follows the `{ why, goodLooksLike, gateText }` shape. Use underscore section IDs.

- [ ] **Step 2: Run tests to verify no regressions**

```bash
npx vitest run
```

Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add src/utils/rationaleGuidance.js
git commit -m "feat(act): add rationale guidance for all ACT templates and sections"
```

### Task 12: Register in server

**Files:**
- Modify: `server/server.mjs`

- [ ] **Step 1: Add ACT to SERVER_PLAN_TEMPLATES**

After the `aat` entry in `SERVER_PLAN_TEMPLATES` (around line 71), add:
```js
act: Object.freeze({
  templatePath: path.join(ROOT, "src/data/act-template.json"),
  version: "0.1.0",
  track: "AGENT_CONTROL",
  attachLegacyBindings: false,
}),
```

- [ ] **Step 2: Commit**

```bash
git add server/server.mjs
git commit -m "feat(act): register ACT plan in server template allowlist"
```

---

## Chunk 5: Verification & Documentation

### Task 13: Full verification

- [ ] **Step 1: Run full test suite**

```bash
npx vitest run
```

Expected: All tests pass (~860+), 0 failures.

- [ ] **Step 2: Run production build**

```bash
npx vite build
```

Expected: Build succeeds, no errors.

- [ ] **Step 3: Verify ACT appears in plan selection**

Start dev server, create a new project, verify "Agent Control Track" appears in plan list. Create an ACT project and verify 7 phases render with correct names.

### Task 14: Update documentation and final commit

**Files:**
- Modify: `CODING_LOG.md`
- Modify: `LESSONS_LEARNED.md`
- Modify: `docs/data-dictionary.md`

- [ ] **Step 1: Update CODING_LOG.md**

Add entry for ACT implementation covering: new files, modified files, key decisions, test results.

- [ ] **Step 2: Update LESSONS_LEARNED.md**

Add section for ACT-specific lessons:
- BFS graph connectivity validation pattern
- Layer enforcement as a gate check concern
- 0-indexed vs 1-indexed phase IDs
- Cross-phase check density (5 of 7 phases read other phases)

- [ ] **Step 3: Update data-dictionary.md**

Add `AGENT_CONTROL` track to the governance tracks table. Add ACT template IDs to the template reference section if it exists.

- [ ] **Step 4: Commit and push**

```bash
git add CODING_LOG.md LESSONS_LEARNED.md docs/data-dictionary.md
git commit -m "docs: add ACT implementation to logs, lessons learned, and data dictionary"
git push
```
