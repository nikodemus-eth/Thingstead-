// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { execFile } from "node:child_process";
import { promises as fsp } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { runQuietSeedDemo } from "../../server/quiet-seed-demo.mjs";

const execFileAsync = promisify(execFile);
let tmpRoots = [];

async function makeTempRoot() {
  const root = await fsp.mkdtemp(path.join(os.tmpdir(), "thingstead-verify-audit-"));
  tmpRoots.push(root);
  return root;
}

afterEach(async () => {
  for (const root of tmpRoots) {
    await fsp.rm(root, { recursive: true, force: true });
  }
  tmpRoots = [];
});

describe("verify-audit CLI", () => {
  it("verifies the quiet-seed signed plan against audit.log", async () => {
    const repoRoot = await makeTempRoot();
    const thingspaceRoot = await makeTempRoot();
    const demo = await runQuietSeedDemo({ repoEvidenceRoot: repoRoot, thingspaceRoot });

    const { stdout } = await execFileAsync(path.resolve("verify-audit"), [
      "--plan",
      path.join(repoRoot, "signed-plan.json"),
      "--sig",
      path.join(repoRoot, "plan.sig"),
      "--log",
      path.join(repoRoot, "audit.log"),
    ]);

    expect(stdout).toContain(`audit verified: ${demo.brief.planHash}`);
    expect(stdout).toContain("signer: quiet-seed-user@local");
  });

  it("exits non-zero when the plan no longer matches the signature bundle", async () => {
    const repoRoot = await makeTempRoot();
    const thingspaceRoot = await makeTempRoot();
    await runQuietSeedDemo({ repoEvidenceRoot: repoRoot, thingspaceRoot });
    const planPath = path.join(repoRoot, "signed-plan.json");
    const plan = JSON.parse(await fsp.readFile(planPath, "utf8"));
    await fsp.writeFile(planPath, `${JSON.stringify({ ...plan, task: "tampered" }, null, 2)}\n`);

    await expect(execFileAsync(path.resolve("verify-audit"), [
      "--plan",
      planPath,
      "--sig",
      path.join(repoRoot, "plan.sig"),
      "--log",
      path.join(repoRoot, "audit.log"),
    ])).rejects.toMatchObject({ code: 1 });
  });
});
