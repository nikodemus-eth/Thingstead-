# Optimization & Corrections Plan

Based on exhaustive codebase analysis. 25 findings, 2 critical/high, 6 medium, 17 low.

---

## Critical / High Priority

### Task 1: Fix getStorageUsage() browser crash
**Critical bug.** `src/utils/storage.js` line 101 calls `getDb().prepare(...)` — the better-sqlite3 API. Crashes in the browser where the WASM oo1 driver has no `.prepare()`. Every other KV operation uses the adapter layer but this bypasses it.

**Fix:** Move the storage usage query into `sqliteDb.js` as an exported `getStorageUsageBytes()` function using `dbGetRow()`, then call it from `storage.js`.

**Files:** `src/utils/sqliteDb.js`, `src/utils/storage.js`

### Task 2: Wire AAT gate checks into runtime pipeline
**High architectural gap.** `aatGateChecks.js` exports `runAatPhaseChecks` but it is never called from the kernel's gate evaluation pipeline. In production, AAT projects bypass all CTL checks.

**Fix:** Export from `kernel/index.js`. Integrate into `gateEvaluator.js` — when project.track is AGENT_AUTOMATION, call `runAatPhaseChecks` after generic completeness check.

**Files:** `src/kernel/gateEvaluator.js`, `src/kernel/index.js`

---

## Medium Priority

### Task 3: Add null guard on runAatPhaseChecks
If `phase` is null/undefined, `phase.id` throws TypeError.

**Fix:** Add `if (!phase) return ["Phase is null or undefined."];`

**File:** `src/kernel/aatGateChecks.js`

### Task 4: Normalize checker function signatures
T1-T3 take only `(phase)`, T4-T7 take `(phase, project)`. Dispatcher always passes both.

**Fix:** Add `project` parameter to T1-T3 signatures.

**File:** `src/kernel/aatGateChecks.js`

### Task 5: Add type guards in checkT7
If `drift_detection` is a non-object primitive, `Object.keys()` would throw.

**Fix:** Add `typeof x === "object" && x !== null` guards.

**File:** `src/kernel/aatGateChecks.js`

### Task 6: Validate adversarial_tests minimum_count
When policy requires adversarial tests, `minimum_count >= 1` is not checked.

**Fix:** Add the check alongside unit/contract/policy checks.

**File:** `src/kernel/aatGateChecks.js`

### Task 7: Detect orphaned adversarial test results
Results with test_ids that don't match any test definition are silently ignored.

**Fix:** Report orphaned results as errors.

**File:** `src/kernel/aatGateChecks.js`

### Task 8: Move AAT policy extension into track config
`policy.aat` is set by the seed after build, bypassing policy compilation.

**Fix:** Add `aat` defaults to AGENT_AUTOMATION policyOverrides in `trackPolicies.js`.

**Files:** `src/kernel/trackPolicies.js`, `src/plans/aat/seeds/bounded-summarization-agent.seed.js`

### Task 9: Add missing happy-path tests
`aatGateChecks.test.js` has no tests for T2, T3, T6.

**Fix:** Add happy-path tests using the seed's field_values.

**File:** `src/kernel/aatGateChecks.test.js`

---

## Low Priority

### Task 10: Add UI definitions structural test
No tests for `ui-definitions.js`.

**Fix:** Assert all 11 template IDs present and map is frozen.

**File:** `src/plans/aat/ui-definitions.test.js`

### Task 11: Fix test count in CODING_LOG
Log says 28 red team tests, actual count is 51.

**File:** `CODING_LOG.md`

### Task 12: Add JSDoc to AAT modules
Missing JSDoc on builder and checker functions.

**Files:** `src/plans/aat/index.js`, `src/kernel/aatGateChecks.js`

### Task 13: Freeze AAT constants
`AAT_PHASE_NAMES` and UI definition internals not frozen.

**Files:** `src/plans/aat/validate.js`, `src/kernel/aatGateChecks.js`

### Task 14: Add comment explaining kvClear/resetDb adapter bypass
These call `db.exec()` directly without adapter.

**File:** `src/utils/sqliteDb.js`

### Task 15: Fix seed test isolation
Seed created at module scope, shared across tests.

**File:** `src/plans/aat/seeds/bounded-summarization-agent.seed.test.js`

### Task 16: Add validate.js edge case tests
Only 3 tests, missing null/empty/duplicate cases.

**File:** `src/plans/aat/validate.test.js`

---

## Order

1. Task 1 (critical browser crash)
2. Task 2 (AAT gate integration)
3. Tasks 3-9 (medium fixes in one pass)
4. Tasks 10-16 (test and style cleanup)
5. Full test suite verification
6. Update logs and docs
7. Commit and push
