# Lessons Learned — Thingstead+

## Inherited from AIPO Document Creator

### Phase Color Readability
- Phase colors need WCAG AA contrast ratios (4.5:1 for normal text, 3:1 for large text)
- Light backgrounds (White/Gray, Yellow) need dark text; most other phases use white text
- Dual color system works well: primary `bg`/`text` for banners + lighter variants for cards

### Template-Driven Architecture
- One generic model for all artifact types is far better than one model per template
- Stable identifier keys (like `sectionKey`) enable data portability across template versions
- Template versioning should be forward-only (new version, never mutate old) to preserve audit trail

### Document Versioning Strategy
- Deep-copy in a single transaction is essential for atomicity
- Self-referential `previousVersionId` creates a natural linked list for version history
- Resetting approval signatures on new versions preserves workflow structure while requiring fresh sign-offs

### Status State Machine
- Server/storage-side validation of allowed transitions prevents invalid states
- One-way transitions (DRAFT→IN_REVIEW→APPROVED→HISTORICAL) simplify the model
- Document status is separate from artifact completion status — they serve different purposes

## Thingstead-Specific Insights

### Plan Registry Pattern
- Static imports in `loader.js` are required for Vite bundler compatibility (no dynamic `import()`)
- Plan definitions are pure metadata (JSON); builders are code (JS functions)
- Plan validation is separate from plan building — keeps concerns clean
- The registry maps plan IDs to builder+validator pairs; the loader maps IDs to definitions

### Data Model Extensibility
- Thingstead's project schema allows arbitrary top-level keys — AIPO-specific fields can be added without schema version bumps
- Existing components null-check new fields naturally — plan-specific features degrade gracefully
- The reducer works generically with phases and artifacts — no hardcoded phase counts

### Integration Test Fragility
- Integration tests that encode the exact creation flow (click order) break when the flow changes
- Adding a plan selection step between name and governance required updating the test helper
- Fix: test helpers should be the single source of truth for multi-step flows — change one helper, fix all tests

### Multi-Plan UI Considerations
- PhaseNav grid must be flexible: `repeat(auto-fill, minmax(220px, 1fr))` handles both 6 and 8+ phases
- Phase colors should be data-driven (stored per phase in template data), not hardcoded per plan
- Plan-specific components (ApprovalPanel, DocVersionHistory, ClassificationBadge) are conditionally rendered based on `plan_id` — zero overhead for plans that don't use them

### Reducer Design for Plan Extensions
- A generic `UPDATE_PROJECT_META` action handles project-level field changes without needing plan-specific actions
- The snapshot-push pattern for undo/redo must be followed by ALL mutations — classification level changes are undoable just like artifact edits

## Track-Aware Kernel Design (TS-FEAT-004)

### Optional Trailing Parameters for Backward Compatibility
- Extending function signatures with optional trailing parameters (`isGateReady(phase, resolver, policy, trackPolicy)`) preserves all existing call sites without changes
- This works because JavaScript passes `undefined` for missing arguments, and the new code checks for `undefined` before branching
- Same pattern applied to ledger functions (`createGenesisEntry`, `appendEntry`) — existing callers pass fewer args, new code handles `undefined` gracefully

### Conditional Hash Computation
- Ledger hashes must be backward-compatible: existing chains must produce identical hashes after the code change
- Solution: only include new fields in hash computation when they are defined (`if (entry.track !== undefined)`)
- `stableStringify` already skips `undefined` values, so omitting the field entirely preserves the hash input

### Track Policy Layering
- Three-layer policy merge (DEFAULT ← track ← user) gives clear precedence without complex inheritance
- Track overrides are declarative data in `trackPolicies.js`, not scattered conditionals
- `deepMerge` (already in the codebase) handles nested policy objects correctly

### Template Data Counts vs Plan Estimates
- Template JSON files are the canonical source of truth for artifact counts — plan documentation is an approximation
- Tests should assert against what the builder actually produces (from template data), not what the design doc estimated
- The waterfall plan estimated 32 artifacts but the template has 34; the test should match reality

### Iterative Gate Bypass Pattern
- Agile sprint-loop phases need different gate semantics than waterfall phases
- The cleanest approach: check track policy at the top of `isGateReady()` and return early for iterative phases
- This keeps the core sequential logic untouched — no mode flags threading through the evaluation pipeline
- Release gates (non-iterative phases) still enforce full completeness even in agile tracks

### jsdom localStorage Compatibility (vitest 4.x + jsdom 28)
- vitest 4.x with jsdom 28 can provide `globalThis.localStorage` as an **empty object** — no `clear`, `setItem`, `getItem`, or any methods
- The test setup file's defensive check (`if (localStorage?.clear)`) silently skipped cleanup but didn't prevent tests from crashing when they called `localStorage.clear()` directly
- Fix: polyfill a full `Map`-backed `localStorage` in `src/test/setup.js` when the native one is broken. This is test-only code and doesn't affect production builds
- General principle: **test setup files should guarantee the environment contract**, not just guard against missing features. If a test expects `localStorage.clear()`, setup must ensure it exists

## Client-Side SQLite Migration

### Synchronous In-Memory Adapter Pattern
- Running SQLite entirely in-memory with synchronous reads/writes means **zero consumer changes** — all existing `storage.js` callers work identically
- The one async operation is `initDb()` (loading WASM binary), which happens once at app startup before any React render
- Persistence to IndexedDB is fire-and-forget via debounced serialization — reads never hit IndexedDB

### Environment Branching for Test vs Browser
- `better-sqlite3` (native Node binding) in tests vs `@sqlite.org/sqlite-wasm` in browser — same SQL, same synchronous API shape
- Detection via `typeof process !== "undefined" && process.versions?.node` is reliable and doesn't need build-time flags
- This avoids needing WASM loading in the test environment, which would add latency and complexity to every test run

### Migration from localStorage Must Be Idempotent
- The migration reads all `cpmai-*` keys from localStorage, writes them to SQLite, then deletes from localStorage
- Running `initDb()` again (e.g., page refresh) must not crash if keys are already gone from localStorage
- Test: verifying migration works, then re-running `initDb()` confirms idempotency

### Transaction-Based Atomicity Replaces Crash Recovery
- The old `TX_KEY` pattern wrote a journal key to localStorage before multi-key updates, then cleaned up on success — crash recovery checked for the journal on next load
- SQLite's built-in `db.transaction()` provides true ACID atomicity with automatic rollback — simpler, more reliable, and no orphaned journal keys
- `kvSetMany` wraps all inserts in a single transaction; a NOT NULL violation on any entry rolls back all changes

### Vite WASM Configuration
- `@sqlite.org/sqlite-wasm` must be excluded from Vite's dependency optimizer (`optimizeDeps.exclude`) — it ships pre-built WASM that can't be ESM-optimized
- `.wasm` files need `assetsInclude` so Vite serves them with correct MIME types
- Cross-origin isolation headers (COOP/COEP) are required for `SharedArrayBuffer`, which the WASM module uses for OPFS persistence
- `better-sqlite3` warnings in production build (`fs`/`path` externalized) are harmless — the `IS_NODE` branch is dead code in the browser

## Red Team Testing

### Recursive Fallback Guard Pattern
- `resolveConstraint` in `policy.js` has an infinite recursion bug: when a path doesn't exist in `DEFAULT_POLICY`, the fallback line recurses without checking if `source === DEFAULT_POLICY` already
- General lesson: **any function that falls back to a "default" source must guard against the default source also missing the path** — either check `if (source === defaultSource) return undefined` or use a separate `lookupInDefault()` function with no recursion
- The fix is a one-line guard, but the pattern is important to catch in code review

### JavaScript `\s` Does Not Match All Unicode Whitespace
- `rationale.replace(/\s+/g, "").length` only strips ASCII whitespace (space, tab, newline, etc.)
- Unicode whitespace characters like `\u200B` (zero-width space), `\u2003` (em space), `\uFEFF` (BOM) are NOT matched by `\s`
- For security-sensitive length checks (rationale minimums, attestation notes), consider using a Unicode-aware regex like `/[\s\u200B\u200C\u200D\uFEFF\u00A0\u2000-\u200A\u2028\u2029]/g`
- This applies to both `policyEnforcer.js` (waiver rationale) and `integrity.js` (waiver rationale warning)

### Parameterized SQL Prevents Injection in SQLite KV
- Keys like `'; DROP TABLE kv; --` and UNION injection attempts are harmless because all KV operations use parameterized prepared statements (`db.prepare().run(key, value)`)
- Never use string interpolation for SQL in the KV layer — the `getStmt` cache pattern ensures all queries go through `db.prepare()`

### Strict ISO8601 Validation Trade-off
- `isIso8601()` uses `date.toISOString() === value` which requires exact format including `.000Z` milliseconds
- This rejects valid ISO8601 timestamps like `"2025-01-01T00:00:00Z"` (no milliseconds) or `"2025-01-01T00:00:00+00:00"` (offset format)
- This is a deliberate strictness choice — it prevents ambiguity in canonical forms — but it can cause import failures with external tools that use different ISO8601 formats

### Cross-Driver SQLite API Compatibility
- `better-sqlite3` and `@sqlite.org/sqlite-wasm` oo1 have fundamentally different prepared statement APIs despite both being SQLite in JS
- `stmt.run(p1, p2)` in better-sqlite3 becomes `db.exec({ sql, bind: [p1, p2] })` in WASM oo1
- `stmt.get(p1)` returns a row object in better-sqlite3; WASM oo1 uses `db.selectObject(sql, [p1])` which throws on 0 rows
- `db.transaction(fn)` returns a wrapper function in better-sqlite3 (must call it), but runs immediately in WASM oo1
- `db.export()` in better-sqlite3 becomes `sqlite3.capi.sqlite3_js_db_export(db)` in WASM
- Solution: thin adapter functions (`dbRun`, `dbGetRow`, `dbTransaction`) that branch on `IS_NODE`
- General lesson: test with the actual browser driver, not just the Node stand-in

### Vite WASM Module Loading Pitfalls
- `optimizeDeps.exclude` is required for WASM packages — pre-bundling breaks relative `.wasm` binary path resolution
- Removing then re-adding the exclude does not clear the stale cache — must manually delete `node_modules/.vite`
- Dynamic `import()` of excluded packages still resolves correctly in Vite dev mode after a clean cache
- The `assetsInclude` config ensures `.wasm` files get proper MIME types when served

### Red Team Tests as Separate Files
- Naming convention: `*.redteam.test.js` keeps adversarial tests organizationally distinct from happy-path tests
- Red team tests verify **rejection** behavior (fail-closed, hash mismatches, constraint violations) rather than acceptance
- Discovered bugs should be documented with `KNOWN BUG:` prefix in test names and assertions that verify the *current* (buggy) behavior — this creates regression tests that will break when the bug is fixed, prompting the fix to update the test

## Agent Control Track (ACT) Integration

### BFS Graph Connectivity as a Gate Check
- Execution graphs can have unreachable nodes that represent dead agent logic — orphan nodes that no edge path reaches from the entry point
- BFS from `entry_point` across the adjacency list catches this at gate time, not at runtime
- The BFS is lightweight (O(V+E)) and runs only at gate evaluation, not on every render
- Pattern: build `Map<nodeId, neighbor[]>` from edges, BFS from entry, compare visited set against all nodeIds

### Layer Enforcement in Execution Graphs
- ACT's dual-layer architecture requires that decision nodes (routing choices) live on the control plane (SLM)
- This is enforced as a gate check: `node_type === "decision" && layer !== "control"` → error
- Execution nodes can be on either layer — the layer assignment is about which model class processes the work
- This is a pattern that AAT doesn't have because AAT treats agents as monolithic

### Cross-Phase Validation Density
- ACT has 5 of 7 phases reading other phases (T1→T0, T2→T3, T3→T0, T5→T3, T6→T0+T3) — much denser than AAT
- The `(phase, project)` signature on all checkers makes this possible without special wiring
- Key risk: cross-phase checks can create confusing error messages when the source phase data is wrong but the error appears on the consuming phase
- Mitigation: error messages should always name both the checking phase and the source phase

### 0-Indexed vs 1-Indexed Phase IDs
- AAT uses 1-indexed phases (T1–T7), ACT uses 0-indexed (T0–T6) — both are valid
- The PHASE_CHECKERS map is keyed by phase.id, so the indexing is internal and doesn't affect consumers
- The Tx naming convention naturally starts at T0 for ACT's Intent Definition phase

## Agent Automation Track (AAT) Integration

### Plan Integration Pattern: buildProjectFromTemplate
- New plans should prefer `buildProjectFromTemplate` from `buildUtils.js` over hand-rolling project construction — it handles policy compilation, UUID generation, governance mode normalization, and standard field scaffolding
- The `phaseExtras` callback allows plan-specific fields per phase without modifying the shared builder
- `templateSlug` in template data maps to `artifact.template_id` in the built project — this is how artifacts bind to their templates

### CTL Gate Checks as a Separate Layer
- The generic gate engine (`isGateReady` + `generateGateProof`) handles structural completeness: are artifacts done or waived?
- AAT adds a **semantic validation layer** (`aatGateChecks.js`) that enforces cross-artifact constraints: tool allow/deny overlap, routing coverage, denied tool cross-phase checks, adversarial test failure blocking
- This separation means the generic engine never needs plan-specific logic — new tracks add their own CTL modules
- Key pattern: each phase has its own checker function in a `PHASE_CHECKERS` map, dispatched by phase ID

### Cross-Phase Validation
- AAT T4 (Capability Mapping) must cross-check against T1 (Policy Card) to verify no capability uses a denied tool
- This requires the full project object, not just the current phase — gate check functions receive `(phase, project)` to enable cross-phase lookups
- The pattern is: find the other phase by ID, extract its artifact's field_values, validate the relationship

### UI Field Definitions as Presentation Metadata
- The UI layer maps template fields to control types without introducing persistence or validation concerns
- Sections group related fields for authoring ergonomics; field `path` maps to `field_values[path]`
- Object arrays use `item_schema` to define repeatable row shapes — this is the most complex control type
- `json_editor` kind is a clean fallback for fields like `input_schema`/`output_schema` that are too complex for structured editors in MVP
- The UI definition is a frozen lookup table, not a reactive component — rendering logic consumes it declaratively

### Seed Projects for End-to-End Verification
- A seed factory function (e.g., `createBoundedSummarizationAgentSeed`) proves the full integration path: plan → builder → artifacts → field_values → gate checks → pass
- Seeds should populate realistic starter data that passes all gate checks — this makes them immediately useful for UI development, integration testing, and demos
- The seed must use the plan's real builder (`buildNewAatProject`) and layer field_values on top, rather than constructing a project from scratch — this ensures the seed stays compatible with builder changes

## Accessibility (WCAG 2.1 AA)

### eslint-plugin-jsx-a11y Catches Collateral Damage
- Adding `aria-label` to a search input caused 3 integration test failures because the label text ("Search artifacts, phases, notes, rationale") contained words that existing `getByText(/rationale/i)` queries also matched
- Fix: use a concise aria-label ("Search project content") that doesn't overlap with field-level text patterns
- General lesson: accessible names should be unique enough to avoid colliding with existing text content in the DOM

### Table Captions vs aria-label
- `<caption className="sr-only">` is the semantic HTML approach for table descriptions, but testing-library's `getByText` finds caption text even when visually hidden
- For tables where the caption text would collide with existing label queries, `aria-label` on the `<table>` element is a cleaner alternative — axe-core accepts both approaches

### Frozen Policy Objects Break Test Mutations
- When `compilePolicyForTrack` returns frozen policy objects (via `Object.freeze` in `trackPolicies.js`), red team tests that mutate `project.policy.aat.*` throw `TypeError: Cannot assign to read only property`
- Fix: deep-copy the policy in test helpers with `JSON.parse(JSON.stringify(project.policy))`
- General lesson: frozen constants are good for production safety but require test helpers to create mutable copies

## Content & Guidance Layers

### Rationale Guidance as a Content Registry
- Rationale guidance is content, not logic — it belongs in a separate registry (`rationaleGuidance.js`) keyed by `templateId/sectionId`, not hardcoded in components
- The fallback pattern (section-specific → baseline) keeps the system extensible without requiring every template to define custom guidance
- Each guidance block has three parts: WHY THIS MATTERS, WHAT GOOD LOOKS LIKE, GATE READINESS — this structure is consistent across all contexts (artifact rationale, waiver rationale, gate decision attestation)

### Governed Rationale as a First-Class Field
- Rationale governance must be on the artifact (`rationale_policy`), not only the template, because some tracks (AAT) don't resolve to template registry entries
- The evaluator reads `rationale_policy` from `template?.rationale_policy || artifact?.rationale_policy` — whichever has it wins
- This makes the system track-neutral: any template data file can opt into rationale governance by adding the policy, without kernel changes
- Strict mode rejects placeholder text deterministically (blacklist-based, not AI) — keeps the evaluator fast and predictable
- High-risk designation is per-artifact, not per-track — the same track can have both strict and basic artifacts

### Section ID Naming Must Match Across Layers
- UI definitions, rationale guidance keys, and guided step builders all reference section IDs
- A mismatch between hyphens (`authority-model`) and underscores (`authority_model`) causes silent fallback to baseline guidance with no error
- Lesson: pick one convention and enforce it — the UI definitions are the source of truth since they're what the rendering layer consumes

## Code Review Patterns

### useMemo Removal Is a Performance Regression in Hot Render Paths
- Replacing `useMemo` with an IIFE to silence exhaustive-deps warnings causes the computation to run on every render — including every keystroke in `ArtifactEditor`
- The correct fix is to add the missing dependencies to the array, not to drop memoisation
- Any component that hosts text inputs is a hot render path — guidance lookups, template resolution, and section traversal must be memoised

### Quadruple Event Listener Anti-Pattern
- Registering the same handler on both `window` and `document` for both `keydown` and `keyup` fires the handler 4 times per keypress
- `requestAnimationFrame` defers but does not deduplicate — 4 RAF callbacks are queued
- A single `document keydown` capture listener is sufficient for modal Escape handling

### Unguarded Sync Throws in Async HTTP Handlers
- `readFileSync` + `JSON.parse` without try/catch inside an `async` handler becomes a rejected Promise
- Raw `http.Server` (no Express) has no error middleware — the connection hangs until TCP timeout
- Always wrap sync filesystem calls in try/catch when they're on the request path

## Sovereignty Proofs

### Cryptographic Demos Need Verifiable Artifacts, Not Narrative Only
- The useful review surface is a small chain: canonical plan bytes, SHA-256 plan hash, Ed25519 signature, audit line, result hash, and a local verify command.
- Demo keys must be clearly scoped as demo-only, but the verification path should be real: tampering the plan or signer must fail closed.
- A signature bundle cannot be its own trust anchor; verifier code must bind signer IDs to a trusted public-key registry and reject self-signed trusted-signer claims.
- The audit outcome is part of the proof, not ambient metadata. Sign an audit-entry hash that covers timestamp, plan hash, signer, result hash, and acceptability tier so result/tier edits fail closed.
- Deterministic timestamps and fixture input make reviewer evidence repeatable without pretending the demo is a live production run.

### Thingspace Writes Need an Explicit Degraded State
- If local repo artifacts are written but Thingspace archival is unavailable, the correct output is `degraded-local-only`, not success.
- Receipts and brief cards should name the degraded state directly so the UI remains truthful and reviewers can distinguish shipped proof from archival proof.

### Browser Verification on iCloud Checkouts Needs Native-Optional Fallbacks
- Playwright's optional `fsevents` load can block in iCloud-backed `node_modules`; preloading a tiny `fsevents` failure shim forces Chokidar polling and keeps e2e verification deterministic.
- `@sqlite.org/sqlite-wasm` must load an actual `.wasm` asset in production builds. In this Rolldown/Vite setup, an explicit Vite plugin copy/serve path is more reliable than relying on `?url` emission for this package.

### Stale Integration Experiments Should Not Stay In Tooling Scope
- If a side integration is not part of the current product boundary, keeping its files in the checkout can quietly contaminate lint, coverage, and test results.
- Closeout should either finish the integration as a governed feature or remove it from source, tests, docs, and ignore rules so the remaining verification surface is truthful.

### Coverage Gates Need A Coverable Unit Surface Plus Named Integration Evidence
- A Vitest V8 gate should measure code that can run in-process under Vitest; child-process server paths, browser UI flows, build plugins, and CLI entrypoints need their own explicit verification lanes.
- Keep the coverage include list small enough to be literal 100%, and document the alternate evidence command for every side-effectful executable surface that is intentionally outside the unit coverage gate.

### Browser Specs Should Assert Durable State, Not Incidental Pixels
- Drag-and-drop tests become flaky when they compare post-reload pixel boxes across browser engines; assert the persisted grid coordinates and use pixels only to prove a visible move happened.
- If persistence is intentionally debounced, the e2e contract must wait for that flush window before reloading. Otherwise the test is measuring a race against storage export timing rather than product behavior.
- Playwright assertions should write screenshots to `testInfo.outputPath(...)` or ignored artifact directories; checked-in evidence should be refreshed only by explicit evidence-capture commands.
