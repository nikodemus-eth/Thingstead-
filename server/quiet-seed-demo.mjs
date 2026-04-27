import { promises as fsp } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  appendAuditEntry,
  buildAuditEntry,
  canonicalPlanBytes,
  hashBytes,
  signAuditEntry,
  signPlan,
} from "./audit-log.mjs";

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), "..");

export const QUIET_SEED_SIGNER = "quiet-seed-user@local";
export const QUIET_SEED_SIGNED_AT = "2026-04-27T16:00:00.000Z";
export const QUIET_SEED_EXECUTED_AT = "2026-04-27T16:05:00.000Z";
export const DEFAULT_THINGSPACE_ROOT =
  "/Users/m4/Library/Mobile Documents/com~apple~CloudDocs/runtime/Thingspace/Archivist/Exports/thingstead-quiet-seed-demo";

export const QUIET_SEED_FILENAMES = Object.freeze({
  source: "daily-intake-article.md",
  plan: "signed-plan.json",
  signature: "plan.sig",
  receipt: "execution-receipt.json",
  result: "resulting-summary.md",
  auditLog: "audit.log",
  brief: "sovereignty-brief.json",
});
const ACCEPTED_TIER = "accepted";
const DEGRADED_TIER = "degraded-local-only";

function normalizeOutputRoot(root) {
  if (typeof root !== "string" || root.trim() === "") {
    throw new Error("Output root is required.");
  }
  return path.resolve(root);
}

export function resolveQuietSeedArtifactPath(root, filename) {
  const outputRoot = normalizeOutputRoot(root);
  const target = path.resolve(outputRoot, filename);
  if (!target.startsWith(`${outputRoot}${path.sep}`)) {
    throw new Error(`Artifact path escaped output root: ${filename}`);
  }
  return target;
}

function titleFromArticle(article) {
  const heading = article.split(/\r?\n/).find((line) => line.startsWith("# "));
  return heading ? heading.replace(/^#\s+/, "").trim() : "Quiet Seed Article";
}

export function buildQuietSeedPlan(article) {
  return {
    id: "quiet-seed-plan-001",
    title: "Daily Intake Article Summary",
    signer: QUIET_SEED_SIGNER,
    dataset: "fixtures/quiet-seed/article.md",
    task: "Summarize one article and file it to Thingspace",
    inputs: [{ kind: "markdown", title: titleFromArticle(article) }],
    outputs: [
      QUIET_SEED_FILENAMES.receipt,
      QUIET_SEED_FILENAMES.result,
      QUIET_SEED_FILENAMES.auditLog,
      QUIET_SEED_FILENAMES.brief,
    ],
  };
}

export function summarizeArticle(article, { planHash }) {
  const paragraphs = article
    .split(/\n{2,}/)
    .map((part) => part.replace(/^# .*\n?/, "").trim())
    .filter(Boolean);
  const firstParagraph = paragraphs[0] || article.trim();
  const words = article.trim().split(/\s+/).filter(Boolean).length;
  return [
    `# ${titleFromArticle(article)} - Filed Summary`,
    "",
    `Plan hash: ${planHash}`,
    "Signer: quiet-seed-user@local",
    "Filed to: Thingspace/Archivist/Exports/thingstead-quiet-seed-demo",
    "",
    "## Summary",
    firstParagraph,
    "",
    "## Intake Metrics",
    `- Source words: ${words}`,
    "- Task: Summarize one article and file it to Thingspace",
    "- Result: Archived proof with signed plan and receipt",
    "",
  ].join("\n");
}

async function writeArtifact(root, filename, content) {
  const target = resolveQuietSeedArtifactPath(root, filename);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  await fsp.writeFile(target, content, "utf8");
  return target;
}

async function writeArtifactSet(root, artifacts) {
  const paths = {};
  for (const [key, value] of Object.entries(artifacts)) {
    paths[key] = await writeArtifact(root, QUIET_SEED_FILENAMES[key], value);
  }
  return paths;
}

function buildProofArtifacts({ article, plan, planHash, resultMarkdown, resultHash, acceptabilityTier }) {
  const auditFields = {
    timestamp: QUIET_SEED_EXECUTED_AT,
    planHash,
    signer: QUIET_SEED_SIGNER,
    resultHash,
    acceptabilityTier,
  };
  const auditLine = buildAuditEntry(auditFields);
  const signedPlan = {
    ...signPlan(plan, {
      signer: QUIET_SEED_SIGNER,
      signedAt: QUIET_SEED_SIGNED_AT,
    }),
    ...signAuditEntry(auditFields),
  };
  const receipt = {
    id: "quiet-seed-receipt-001",
    plan_hash: planHash,
    signer: QUIET_SEED_SIGNER,
    executed_at: QUIET_SEED_EXECUTED_AT,
    result_hash: resultHash,
    artifacts_produced: Object.values(QUIET_SEED_FILENAMES),
  };
  const brief = {
    title: "Daily Intake -> Signed Plan -> Executed Outcome -> Archived Proof",
    planHash,
    signer: QUIET_SEED_SIGNER,
    signedAt: QUIET_SEED_SIGNED_AT,
    executedAt: QUIET_SEED_EXECUTED_AT,
    artifactsProduced: Object.values(QUIET_SEED_FILENAMES),
    acceptabilityTier,
  };
  return {
    auditLine,
    brief,
    receipt,
    signature: signedPlan,
    artifacts: {
      source: article,
      plan: `${JSON.stringify(plan, null, 2)}\n`,
      signature: `${JSON.stringify(signedPlan, null, 2)}\n`,
      receipt: `${JSON.stringify(receipt, null, 2)}\n`,
      result: resultMarkdown,
      auditLog: appendAuditEntry("", auditLine),
      brief: `${JSON.stringify(brief, null, 2)}\n`,
    },
  };
}

export async function runQuietSeedDemo({
  repoEvidenceRoot = path.join(ROOT, "evidence/quiet-seed-demo"),
  thingspaceRoot = process.env.THINGSTEAD_QUIET_SEED_THINGSPACE_ROOT || DEFAULT_THINGSPACE_ROOT,
  sourcePath = path.join(ROOT, "fixtures/quiet-seed/article.md"),
  skipThingspace = false,
} = {}) {
  const article = await fsp.readFile(sourcePath, "utf8");
  const plan = buildQuietSeedPlan(article);
  const planHash = hashBytes(canonicalPlanBytes(plan));
  const resultMarkdown = summarizeArticle(article, { planHash });
  const resultHash = hashBytes(resultMarkdown);
  let proof = buildProofArtifacts({
    article,
    plan,
    planHash,
    resultMarkdown,
    resultHash,
    acceptabilityTier: skipThingspace ? DEGRADED_TIER : ACCEPTED_TIER,
  });

  const repoPaths = await writeArtifactSet(repoEvidenceRoot, proof.artifacts);
  let thingspace = { ok: false, skipped: true, paths: {} };
  if (!skipThingspace) {
    try {
      thingspace = {
        ok: true,
        skipped: false,
        paths: await writeArtifactSet(thingspaceRoot, proof.artifacts),
      };
    } catch (error) {
      thingspace = {
        ok: false,
        skipped: false,
        error: error.message,
        paths: {},
      };
      proof = buildProofArtifacts({
        article,
        plan,
        planHash,
        resultMarkdown,
        resultHash,
        acceptabilityTier: DEGRADED_TIER,
      });
      await writeArtifactSet(repoEvidenceRoot, proof.artifacts);
    }
  }

  return {
    ok: true,
    brief: proof.brief,
    plan,
    signature: proof.signature,
    receipt: proof.receipt,
    auditLine: proof.auditLine,
    repoEvidenceRoot: normalizeOutputRoot(repoEvidenceRoot),
    thingspaceRoot: normalizeOutputRoot(thingspaceRoot),
    repoPaths,
    thingspace,
  };
}
