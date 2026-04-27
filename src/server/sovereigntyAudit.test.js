// @vitest-environment node
import { describe, expect, it } from "vitest";
import { generateKeyPairSync } from "node:crypto";

import {
  DEMO_PUBLIC_KEY_PEM,
  appendAuditEntry,
  buildAuditEntry,
  canonicalPlanBytes,
  hashBytes,
  parseAuditLog,
  signAuditEntry,
  signPlan,
  verifyAuditProof,
} from "../../server/audit-log.mjs";

const plan = {
  id: "quiet-seed-plan-001",
  task: "Summarize one article and file it to Thingspace",
  signer: "quiet-seed-user@local",
};

function auditFieldsFor(signed, {
  resultHash = hashBytes("result markdown"),
  acceptabilityTier = "accepted",
} = {}) {
  return {
    timestamp: "2026-04-27T16:05:00.000Z",
    planHash: signed.plan_hash,
    signer: signed.signer,
    resultHash,
    acceptabilityTier,
  };
}

function withSignedAuditEntry(signed, auditFields) {
  return {
    ...signed,
    ...signAuditEntry(auditFields),
  };
}

describe("sovereignty audit proof helpers", () => {
  it("hashes, signs, appends, and verifies a deterministic plan proof", () => {
    const planBytes = canonicalPlanBytes(plan);
    const planHash = hashBytes(planBytes);
    const resultHash = hashBytes("result markdown");
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const auditFields = auditFieldsFor(signed, { resultHash });
    const signedProof = withSignedAuditEntry(signed, auditFields);

    expect(signedProof.plan_hash).toBe(planHash);
    expect(signedProof.public_key_pem).toBe(DEMO_PUBLIC_KEY_PEM);
    expect(signedProof.signature).toMatch(/^[a-f0-9]+$/);
    expect(signedProof.audit_entry_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(signedProof.audit_signature).toMatch(/^[a-f0-9]+$/);

    const line = buildAuditEntry(auditFields);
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
    expect(verifyAuditProof({ plan, signatureBundle: signedProof, auditLog })).toEqual({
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

  it("fails closed when an audit row mutates the signed result hash or tier", () => {
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const signedProof = withSignedAuditEntry(signed, auditFieldsFor(signed));
    const auditLog = appendAuditEntry(
      "",
      buildAuditEntry({
        timestamp: "2026-04-27T16:05:00.000Z",
        planHash: signed.plan_hash,
        signer: signed.signer,
        resultHash: "0".repeat(64),
        acceptabilityTier: "promoted",
      })
    );

    const result = verifyAuditProof({
      plan,
      signatureBundle: signedProof,
      auditLog,
    });

    expect(result).toEqual({
      ok: false,
      error: "AUDIT_ENTRY_HASH_MISMATCH",
      planHash: signed.plan_hash,
    });
  });

  it("fails closed when an audit entry signature is missing", () => {
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const auditLog = appendAuditEntry("", buildAuditEntry(auditFieldsFor(signed)));

    const result = verifyAuditProof({ plan, signatureBundle: signed, auditLog });

    expect(result).toEqual({
      ok: false,
      error: "AUDIT_SIGNATURE_MISSING",
      planHash: signed.plan_hash,
    });
  });

  it("fails closed when an audit entry signature is invalid", () => {
    const signed = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const auditFields = auditFieldsFor(signed);
    const signedProof = withSignedAuditEntry(signed, auditFields);
    const auditLog = appendAuditEntry("", buildAuditEntry(auditFields));

    const result = verifyAuditProof({
      plan,
      signatureBundle: {
        ...signedProof,
        audit_signature: `${signedProof.audit_signature.slice(0, -1)}${
          signedProof.audit_signature.endsWith("0") ? "1" : "0"
        }`,
      },
      auditLog,
    });

    expect(result).toEqual({
      ok: false,
      error: "AUDIT_SIGNATURE_INVALID",
      planHash: signed.plan_hash,
    });
  });

  it("fails closed when the signer identity is not trusted", () => {
    const signed = signPlan(plan, {
      signer: "unknown-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
    });
    const auditLog = appendAuditEntry("", buildAuditEntry(auditFieldsFor(signed)));

    const result = verifyAuditProof({ plan, signatureBundle: signed, auditLog });

    expect(result).toEqual({
      ok: false,
      error: "SIGNER_NOT_TRUSTED",
      planHash: signed.plan_hash,
    });
  });

  it("fails closed when a trusted signer claim uses an untrusted key", () => {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const privateKeyPem = privateKey.export({ type: "pkcs8", format: "pem" });
    const publicKeyPem = publicKey.export({ type: "spki", format: "pem" });
    const forged = signPlan(plan, {
      signer: "quiet-seed-user@local",
      signedAt: "2026-04-27T16:00:00.000Z",
      privateKeyPem,
      publicKeyPem,
    });
    const auditLog = appendAuditEntry(
      "",
      buildAuditEntry({
        timestamp: "2026-04-27T16:05:00.000Z",
        planHash: forged.plan_hash,
        signer: forged.signer,
        resultHash: hashBytes("forged result"),
        acceptabilityTier: "accepted",
      })
    );

    const result = verifyAuditProof({ plan, signatureBundle: forged, auditLog });

    expect(result).toEqual({
      ok: false,
      error: "SIGNER_PUBLIC_KEY_MISMATCH",
      planHash: forged.plan_hash,
    });
  });
});
