# Thingstead (CPMAI Tracker)

Sovereign local-first governance OS for AI agent fleets. Deterministic phases, formal gates, native multi-agent execution, and signed advisory DLC extensions — fully portable.

## License

Thingstead is dual-licensed:

- **Open Source**: [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only)
- **Commercial**: Available for organizations that cannot comply with the AGPL. See [COMMERCIAL_LICENSE.md](COMMERCIAL_LICENSE.md).

The AGPL ensures that anyone deploying Thingstead — including over a network — must share their modifications under the same license. If your use case requires proprietary modifications, the commercial license removes this obligation.

The governance kernel (`src/kernel/`) is architecturally isolated and may be independently licensed in the future.

## Supported Governance Tracks

Thingstead ships with four governance tracks, each encoding a distinct lifecycle methodology:

| Track | Phases | Gate Model | Description |
|-------|--------|------------|-------------|
| **CPMAI** | 6 (sequential) | Sequential / Strict | Cognitive Project Management in AI (PMI-CPMAI) — the original Thingstead lifecycle |
| **AIPO** | 8 (sequential) | Sequential / Strict | AI Project Office governance with classification levels and approval signatures |
| **PMI Waterfall** | 8 (W1–W8) | Sequential / Strict | Traditional PMI waterfall with formal change control, baseline locking, and tiered waiver friction |
| **PMI Agile** | 8 (A1–A8) | Iterative / Release-based | Sprint-loop agile with backlog-governed change control; phases 2–4 (Sprint Planning, Execution, Review) are iterative |

Tracks are defined in the governance kernel (`src/kernel/governanceTracks.js`) and each maps to a specific gate mode, enforcement level, and change control strategy via `src/kernel/trackPolicies.js`.

## Build & Test

```sh
cd Thingstead
npm install
npm test
npm run test:coverage
npm run lint
npm run lint:docs
npm run build
npm run test:e2e
```

`npm run test:coverage` is the 100% in-process coverage gate for the sovereignty proof helpers and browser proof bridge. Server process behavior, static serving, UI workflows, CLI verification, and build/package surfaces are verified by the surrounding commands in `verify:all` and the explicit `verify-audit` command below.

## Verifiable Audit Log Example

This example uses the checked-in demo key only; production signers must provide their own private key material.

```sh
node <<'NODE'
import { readFileSync, appendFileSync } from "node:fs";
import { createHash, createPrivateKey, sign } from "node:crypto";
import { canonicalPlanBytes } from "./server/audit-log.mjs";
const plan = JSON.parse(readFileSync("evidence/quiet-seed-demo/signed-plan.json", "utf8"));
const plan_bytes = canonicalPlanBytes(plan);
const private_key = `-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEIGaeA8ilILgKhI36/DgiHnjA8pax3rohmsrlgdXf8qJO\n-----END PRIVATE KEY-----`;
const plan_hash = createHash("sha256").update(plan_bytes).digest("hex");
const signature = sign(null, Buffer.from(plan_hash), createPrivateKey(private_key)).toString("hex");
const result_hash = createHash("sha256").update(readFileSync("evidence/quiet-seed-demo/resulting-summary.md")).digest("hex");
appendFileSync("audit.log", `2026-04-27T16:05:00.000Z | ${plan_hash} | quiet-seed-user@local | ${result_hash} | accepted\n`);
console.log({ plan_hash, signature });
NODE
```

Sample `audit.log` entry:

```text
2026-04-27T16:05:00.000Z | e36ac0f8fe726f54ae282d0dffa1cd5ea7a823f263016c25408255b14733396c | quiet-seed-user@local | adc0721590daabc1b1c1264bd149f2b54851de25a56ca5b4c9ab4efe01a203c6 | accepted
```

Verify the checked-in quiet-seed proof:

```sh
PATH="$PWD:$PATH" verify-audit --plan evidence/quiet-seed-demo/signed-plan.json --sig evidence/quiet-seed-demo/plan.sig --log evidence/quiet-seed-demo/audit.log
```

This turns governance into a local verification step: the plan hash, signature, signer, result hash, and acceptability tier can be checked without trusting the UI.

## Run

```sh
cd Thingstead
npm run dev
```

LAN-friendly dev:

```sh
cd Thingstead
npm run dev:lan
```

## Portable Distributions

From the repo root:

```sh
node scripts/package/thingstead-portable.mjs
```

Outputs land in `../releases/`.
