// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  DEMO_PUBLIC_KEY_PEM,
  appendAuditEntry,
  buildAuditEntry,
  canonicalPlanBytes,
  hashBytes,
  parseAuditLog,
  signPlan,
  verifyAuditProof,
} from "../../server/audit-log.mjs";

const plan = {
  id: "quiet-seed-plan-001",
  task: "Summarize one article and file it to Thingspace",
  signer: "quiet-seed-user@local",
};

describe("sovereignty audit proof helpers", () => {
  it("hashes, signs, appends, and verifies a deterministic plan proof", () => {
    const planBytes = canonicalPlanBytes(plan);
    const planHash = hashBytes(planBytes);
    const resultHash = hashBytes("result markdown");
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });

    expect(signed.plan_hash).toBe(planHash);
    expect(signed.public_key_pem).toBe(DEMO_PUBLIC_KEY_PEM);
    expect(signed.signature).toMatch(/^[a-f0-9]+$/);

    const line = buildAuditEntry({
      timestamp: "2026-04-27T16:05:00.000Z",
      planHash,
      signer: signed.signer,
      resultHash,
      acceptabilityTier: "accepted",
    });
    const auditLog = appendAuditEntry("", line);

    expect(parseAuditLog(auditLog)).toEqual([
      {
        timestamp: "2026-04-27T16:05:00.000Z",
        plan_hash: planHash,
        signer: "quiet-seed-user@local",
        result_hash: resultHash,
        acceptability_tier: "accepted",
      },
    ]);
    expect(parseAuditLog(null)).toEqual([]);
    expect(verifyAuditProof({ plan, signatureBundle: signed, auditLog })).toEqual({
      ok: true,
      planHash,
      resultHash,
      signer: "quiet-seed-user@local",
      acceptabilityTier: "accepted",
    });
  });

  it("rejects a signature bundle when the plan bytes are tampered", () => {
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const auditLog = appendAuditEntry(
      "",
      buildAuditEntry({
        timestamp: "2026-04-27T16:05:00.000Z",
        planHash: signed.plan_hash,
        signer: signed.signer,
        resultHash: hashBytes("result markdown"),
        acceptabilityTier: "accepted",
      })
    );

    const result = verifyAuditProof({
      plan: { ...plan, task: "different task" },
      signatureBundle: signed,
      auditLog,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toBe("PLAN_HASH_MISMATCH");
  });

  it("rejects audit logs that do not contain the signer for the signed plan", () => {
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const auditLog = appendAuditEntry(
      "",
      buildAuditEntry({
        timestamp: "2026-04-27T16:05:00.000Z",
        planHash: signed.plan_hash,
        signer: "attacker@local",
        resultHash: hashBytes("result markdown"),
        acceptabilityTier: "accepted",
      })
    );

    const result = verifyAuditProof({ plan, signatureBundle: signed, auditLog });

    expect(result.ok).toBe(false);
    expect(result.error).toBe("AUDIT_ENTRY_NOT_FOUND");
  });

  it("fails closed on malformed audit log lines", () => {
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });

    expect(() =>
      verifyAuditProof({ plan, signatureBundle: signed, auditLog: "not | enough | fields\n" })
    ).toThrow(/Invalid audit\.log entry/);
  });

  it("fails closed on empty pipe-delimited audit fields", () => {
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const resultHash = hashBytes("result markdown");

    expect(() =>
      verifyAuditProof({
        plan,
        signatureBundle: signed,
        auditLog: `2026-04-27T16:05:00.000Z | ${signed.plan_hash} |  | ${resultHash} | accepted\n`,
      })
    ).toThrow(/signer must be a non-empty pipe-safe string/);
  });

  it("canonicalizes nested values and rejects unsafe audit fields", () => {
    expect(canonicalPlanBytes({ b: undefined, a: [2, { z: null, y: "yes" }] }))
      .toBe('{"a":[2,{"y":"yes","z":null}],"b":undefined}');

    expect(appendAuditEntry("first\n", "second")).toBe("first\nsecond\n");
    expect(() =>
      buildAuditEntry({
        timestamp: "2026-04-27T16:05:00.000Z",
        planHash: "not-hex",
        signer: "quiet-seed-user@local",
        resultHash: hashBytes("result markdown"),
        acceptabilityTier: "accepted",
      })
    ).toThrow(/planHash must be a 64-character/);
    expect(() =>
      buildAuditEntry({
        timestamp: "2026-04-27T16:05:00.000Z",
        planHash: hashBytes("plan"),
        signer: "bad|signer",
        resultHash: hashBytes("result markdown"),
        acceptabilityTier: "accepted",
      })
    ).toThrow(/signer must be a non-empty pipe-safe string/);
  });

  it("fails closed when the plan hash is right but the signature bytes are invalid", () => {
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const auditLog = appendAuditEntry(
      "",
      buildAuditEntry({
        timestamp: "2026-04-27T16:05:00.000Z",
        planHash: signed.plan_hash,
        signer: signed.signer,
        resultHash: hashBytes("result markdown"),
        acceptabilityTier: "accepted",
      })
    );

    const result = verifyAuditProof({
      plan,
      signatureBundle: {
        ...signed,
        signature: `${signed.signature.slice(0, -1)}${signed.signature.endsWith("0") ? "1" : "0"}`,
      },
      auditLog,
    });

    expect(result).toEqual({
      ok: false,
      error: "SIGNATURE_INVALID",
      planHash: signed.plan_hash,
    });
  });
});
