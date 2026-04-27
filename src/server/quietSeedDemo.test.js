// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { promises as fsp } from "node:fs";
import os from "node:os";
import path from "node:path";

import { verifyAuditProof } from "../../server/audit-log.mjs";
import {
  buildQuietSeedPlan,
  resolveQuietSeedArtifactPath,
  runQuietSeedDemo,
  summarizeArticle,
} from "../../server/quiet-seed-demo.mjs";

let tmpRoots = [];

async function makeTempRoot() {
  const root = await fsp.mkdtemp(path.join(os.tmpdir(), "thingstead-quiet-seed-"));
  tmpRoots.push(root);
  return root;
}

afterEach(async () => {
  for (const root of tmpRoots) {
    await fsp.rm(root, { recursive: true, force: true });
  }
  tmpRoots = [];
});

describe("quiet seed sovereignty demo", () => {
  it("writes a repeatable signed plan, receipt, audit line, result markdown, and brief", async () => {
    const repoRoot = await makeTempRoot();
    const thingspaceRoot = await makeTempRoot();

    const first = await runQuietSeedDemo({ repoEvidenceRoot: repoRoot, thingspaceRoot });
    const second = await runQuietSeedDemo({ repoEvidenceRoot: repoRoot, thingspaceRoot });

    expect(second.brief).toEqual(first.brief);
    expect(first.brief).toMatchObject({
      title: "Daily Intake -> Signed Plan -> Executed Outcome -> Archived Proof",
      signer: "quiet-seed-user@local",
      acceptabilityTier: "accepted",
    });
    expect(first.brief.planHash).toMatch(/^[a-f0-9]{64}$/);
    expect(first.thingspace.ok).toBe(true);

    const plan = JSON.parse(await fsp.readFile(path.join(repoRoot, "signed-plan.json"), "utf8"));
    const signature = JSON.parse(await fsp.readFile(path.join(repoRoot, "plan.sig"), "utf8"));
    const auditLog = await fsp.readFile(path.join(repoRoot, "audit.log"), "utf8");
    const result = verifyAuditProof({ plan, signatureBundle: signature, auditLog });

    expect(result.ok).toBe(true);
    expect(await fsp.readFile(path.join(thingspaceRoot, "resulting-summary.md"), "utf8"))
      .toContain(first.brief.planHash);
  });

  it("records degraded-but-acceptable evidence when Thingspace writing is skipped", async () => {
    const repoRoot = await makeTempRoot();

    const result = await runQuietSeedDemo({
      repoEvidenceRoot: repoRoot,
      skipThingspace: true,
    });

    expect(result.thingspace).toEqual({ ok: false, skipped: true, paths: {} });
    expect(result.brief.acceptabilityTier).toBe("degraded-but-acceptable");
    expect(await fsp.readFile(path.join(repoRoot, "audit.log"), "utf8"))
      .toContain("degraded-but-acceptable");
  });

  it("returns degraded audit truth when the Thingspace write fails after local evidence is written", async () => {
    const repoRoot = await makeTempRoot();
    const blockedParent = await makeTempRoot();
    const thingspaceRoot = path.join(blockedParent, "blocked");
    await fsp.writeFile(thingspaceRoot, "not a directory", "utf8");

    const result = await runQuietSeedDemo({
      repoEvidenceRoot: repoRoot,
      thingspaceRoot,
    });

    expect(result.thingspace.ok).toBe(false);
    expect(result.brief.acceptabilityTier).toBe("degraded-but-acceptable");
    expect(result.auditLine).toContain("degraded-but-acceptable");
    expect(await fsp.readFile(path.join(repoRoot, "audit.log"), "utf8"))
      .toContain("degraded-but-acceptable");
  });

  it("uses fallback article titles, fallback summary text, and rejects escaped artifact paths", () => {
    const article = "No heading here.";
    const plan = buildQuietSeedPlan(article);
    const planHash = "a".repeat(64);

    expect(plan.inputs).toEqual([{ kind: "markdown", title: "Quiet Seed Article" }]);
    expect(summarizeArticle("", { planHash })).toContain("- Source words: 0");
    expect(resolveQuietSeedArtifactPath("/tmp/root", "inside.md"))
      .toBe(path.resolve("/tmp/root", "inside.md"));
    expect(() => resolveQuietSeedArtifactPath("/tmp/root", "../escape.md"))
      .toThrow(/escaped output root/);
    expect(() => resolveQuietSeedArtifactPath("", "inside.md"))
      .toThrow(/Output root is required/);
  });
});
