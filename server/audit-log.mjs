import { createHash, createPrivateKey, createPublicKey, sign, verify } from "node:crypto";

export const DEMO_PRIVATE_KEY_PEM = `-----BEGIN PRIVATE KEY-----
MC4CAQAwBQYDK2VwBCIEIGaeA8ilILgKhI36/DgiHnjA8pax3rohmsrlgdXf8qJO
-----END PRIVATE KEY-----`;

export const DEMO_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAXdhrvruB4cqFo+qcDCkRjRpAet9KIhLN2zXun3I4UWk=
-----END PUBLIC KEY-----`;

export const TRUSTED_PUBLIC_KEYS = Object.freeze({
  "quiet-seed-user@local": DEMO_PUBLIC_KEY_PEM,
});

function stableStringify(value) {
  if (value === null || value === undefined) return JSON.stringify(value);
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
    .join(",")}}`;
}

function assertHex64(value, label) {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value)) {
    throw new Error(`${label} must be a 64-character lowercase SHA-256 hex digest.`);
  }
}

function assertField(value, label) {
  if (typeof value !== "string" || value.trim() === "" || value.includes("|")) {
    throw new Error(`${label} must be a non-empty pipe-safe string.`);
  }
}

function normalizePem(value) {
  return String(value).trim().replace(/\r\n/g, "\n");
}

function normalizeAuditEntryFields(entry) {
  const timestamp = entry?.timestamp;
  const planHash = entry?.planHash ?? entry?.plan_hash;
  const signer = entry?.signer;
  const resultHash = entry?.resultHash ?? entry?.result_hash;
  const acceptabilityTier = entry?.acceptabilityTier ?? entry?.acceptability_tier;
  assertField(timestamp, "timestamp");
  assertHex64(planHash, "planHash");
  assertField(signer, "signer");
  assertHex64(resultHash, "resultHash");
  assertField(acceptabilityTier, "acceptabilityTier");
  return { timestamp, planHash, signer, resultHash, acceptabilityTier };
}

export function canonicalPlanBytes(plan) {
  return stableStringify(plan);
}

export function hashBytes(bytes) {
  return createHash("sha256").update(bytes, "utf8").digest("hex");
}

export function canonicalAuditEntryBytes(entry) {
  const normalized = normalizeAuditEntryFields(entry);
  return stableStringify({
    acceptability_tier: normalized.acceptabilityTier,
    plan_hash: normalized.planHash,
    result_hash: normalized.resultHash,
    signer: normalized.signer,
    timestamp: normalized.timestamp,
  });
}

export function hashAuditEntry(entry) {
  return hashBytes(canonicalAuditEntryBytes(entry));
}

export function signAuditEntry(entry, { privateKeyPem = DEMO_PRIVATE_KEY_PEM } = {}) {
  const auditEntryHash = hashAuditEntry(entry);
  const auditSignature = sign(null, Buffer.from(auditEntryHash, "utf8"), createPrivateKey(privateKeyPem))
    .toString("hex");
  return {
    audit_entry_hash: auditEntryHash,
    audit_signature: auditSignature,
  };
}

export function signPlan(
  plan,
  {
    signer,
    signedAt = new Date().toISOString(),
    privateKeyPem = DEMO_PRIVATE_KEY_PEM,
    publicKeyPem = DEMO_PUBLIC_KEY_PEM,
  } = {}
) {
  assertField(signer, "signer");
  const planBytes = canonicalPlanBytes(plan);
  const planHash = hashBytes(planBytes);
  const signature = sign(null, Buffer.from(planHash, "utf8"), createPrivateKey(privateKeyPem))
    .toString("hex");
  return {
    algorithm: "ED25519_SHA256_PLAN_HASH",
    signer,
    signed_at: signedAt,
    plan_hash: planHash,
    signature,
    public_key_pem: publicKeyPem,
  };
}

export function buildAuditEntry({
  timestamp,
  planHash,
  signer,
  resultHash,
  acceptabilityTier,
}) {
  const normalized = normalizeAuditEntryFields({
    timestamp,
    planHash,
    signer,
    resultHash,
    acceptabilityTier,
  });
  return `${normalized.timestamp} | ${normalized.planHash} | ${normalized.signer} | ${normalized.resultHash} | ${normalized.acceptabilityTier}`;
}

export function appendAuditEntry(existingLog, line) {
  const trimmed = String(existingLog || "").trimEnd();
  return `${trimmed ? `${trimmed}\n` : ""}${line}\n`;
}

export function parseAuditLog(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((part) => part.trim());
      if (parts.length !== 5) {
        throw new Error(`Invalid audit.log entry: ${line}`);
      }
      const [timestamp, plan_hash, signer, result_hash, acceptability_tier] = parts;
      assertField(timestamp, "timestamp");
      assertHex64(plan_hash, "plan_hash");
      assertField(signer, "signer");
      assertHex64(result_hash, "result_hash");
      assertField(acceptability_tier, "acceptability_tier");
      return { timestamp, plan_hash, signer, result_hash, acceptability_tier };
    });
}

export function verifyAuditProof({ plan, signatureBundle, auditLog, trustedPublicKeys = TRUSTED_PUBLIC_KEYS }) {
  const planHash = hashBytes(canonicalPlanBytes(plan));
  if (signatureBundle?.plan_hash !== planHash) {
    return { ok: false, error: "PLAN_HASH_MISMATCH", planHash };
  }

  const signer = signatureBundle?.signer;
  const trustedPublicKeyPem = trustedPublicKeys?.[signer];
  if (!trustedPublicKeyPem) {
    return { ok: false, error: "SIGNER_NOT_TRUSTED", planHash };
  }

  if (normalizePem(signatureBundle.public_key_pem) !== normalizePem(trustedPublicKeyPem)) {
    return { ok: false, error: "SIGNER_PUBLIC_KEY_MISMATCH", planHash };
  }

  const signatureOk = verify(
    null,
    Buffer.from(planHash, "utf8"),
    createPublicKey(trustedPublicKeyPem),
    Buffer.from(signatureBundle.signature, "hex")
  );
  if (!signatureOk) {
    return { ok: false, error: "SIGNATURE_INVALID", planHash };
  }

  const entries = parseAuditLog(auditLog);
  const matches = entries.filter(
    (entry) => entry.plan_hash === planHash && entry.signer === signer
  );
  if (matches.length === 0) {
    return { ok: false, error: "AUDIT_ENTRY_NOT_FOUND", planHash };
  }

  if (!signatureBundle.audit_entry_hash || !signatureBundle.audit_signature) {
    return { ok: false, error: "AUDIT_SIGNATURE_MISSING", planHash };
  }

  const match = matches.find((entry) => hashAuditEntry(entry) === signatureBundle.audit_entry_hash);
  if (!match) {
    return { ok: false, error: "AUDIT_ENTRY_HASH_MISMATCH", planHash };
  }

  const auditSignatureOk = verify(
    null,
    Buffer.from(signatureBundle.audit_entry_hash, "utf8"),
    createPublicKey(trustedPublicKeyPem),
    Buffer.from(signatureBundle.audit_signature, "hex")
  );
  if (!auditSignatureOk) {
    return { ok: false, error: "AUDIT_SIGNATURE_INVALID", planHash };
  }

  return {
    ok: true,
    planHash,
    resultHash: match.result_hash,
    signer: match.signer,
    acceptabilityTier: match.acceptability_tier,
  };
}
