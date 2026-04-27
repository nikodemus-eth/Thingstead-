# Thingstead+ Sovereignty Proof Reviewer Page

## Two-Minute Path

Thingkeeper Golden Path: GCSE Brief -> Plan Draft -> CSO Sign -> Process Swarm Execute -> Deliver to Folder + Thingspace.

1. GCSE Brief - Capture the GCSE source brief as the authority input. Artifact: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Inbox/GCSE_Brief_2026-04-27.md`.
2. Plan Draft - Draft the deterministic execution plan and hash it. Artifact: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Dispatch/GCSE_Plan_Draft.plan.json`.
3. CSO Sign - CSO signs the plan hash before execution. Artifact: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Audit/GCSE_Plan_Draft.plan.sig`.
4. Process Swarm Execute - Process Swarm runs the signed plan and emits a receipt. Artifact: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Dispatch/GCSE_ProcessSwarm.receipt.json`.
5. Deliver to Folder - Final brief package lands in the governed delivery folder. Artifact: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Library/GCSE/GCSE_Final_Brief.md`.
6. Archive Proof - Thingkeeper indexes plan, signature, receipt, and final artifact. Artifact: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Index/GCSE_Proof_Index.json`.

Golden Path visual:

- Repo PNG: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/Thingkeeper/Evidence/gcse-golden-path/thingkeeper-gcse-golden-path.png`
- Repo PDF: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/Thingkeeper/Evidence/gcse-golden-path/thingkeeper-gcse-golden-path.pdf`
- Thingspace copy: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Exports/thingkeeper-gcse-golden-path/`

## Verifiable Audit Line

```text
2026-04-27T16:05:00.000Z | e36ac0f8fe726f54ae282d0dffa1cd5ea7a823f263016c25408255b14733396c | quiet-seed-user@local | adc0721590daabc1b1c1264bd149f2b54851de25a56ca5b4c9ab4efe01a203c6 | accepted
```

Verify locally:

```bash
PATH="$PWD:$PATH" verify-audit --plan evidence/quiet-seed-demo/signed-plan.json --sig evidence/quiet-seed-demo/plan.sig --log evidence/quiet-seed-demo/audit.log
```

## Shipped Thingstead+ Artifacts

- Screenshot: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/Documents/Thingstead+/evidence/quiet-seed-demo/ui-path.png`
- Local recording: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/Documents/Thingstead+/evidence/quiet-seed-demo/quiet-seed-demo.mp4`
- Signed plan JSON: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/Documents/Thingstead+/evidence/quiet-seed-demo/signed-plan.json`
- Signature: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/Documents/Thingstead+/evidence/quiet-seed-demo/plan.sig`
- Execution receipt: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/Documents/Thingstead+/evidence/quiet-seed-demo/execution-receipt.json`
- Result markdown: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/Documents/Thingstead+/evidence/quiet-seed-demo/resulting-summary.md`
- Thingspace copy: `/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Exports/thingstead-quiet-seed-demo/`

## Guards

- SAOE denies the Thingkeeper path when source attribution is missing, the signer is not CSO, or the plan hash changes after signature.
- Thingstead+ rejects tampered plans, self-signed trusted-signer claims, unsigned or mutated audit outcomes, malformed audit lines, corrupt brief evidence, and missing write-intent headers.
- Degraded local-only means the signed plan and receipt exist, but Thingspace archival is marked `degraded-local-only` and the final artifact stays out of promoted Library state.
