// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const WRITE_INTENT_HEADER = "X-Thingstead-Write-Intent";
const WRITE_INTENT_VALUE = "thingstead-ui";
const JSON_WRITE_HEADERS = {
  "Content-Type": "application/json",
  [WRITE_INTENT_HEADER]: WRITE_INTENT_VALUE,
};

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
  });
}

async function waitForOk(url, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start <= timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // keep polling
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Server not ready: ${url}`);
}

describe.sequential("Sovereignty proof API", () => {
  let child = null;
  let baseUrl = "";
  let tmpRoot = "";
  let repoEvidenceRoot = "";
  let thingspaceRoot = "";

  beforeAll(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;

    tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "thingstead-sovereignty-api-"));
    repoEvidenceRoot = path.join(tmpRoot, "repo-evidence");
    thingspaceRoot = path.join(tmpRoot, "thingspace");
    const dataDir = path.join(tmpRoot, "data");
    const distDir = path.join(tmpRoot, "dist");
    await fs.mkdir(dataDir, { recursive: true });
    await fs.mkdir(distDir, { recursive: true });
    await fs.writeFile(path.join(distDir, "index.html"), "<!doctype html><title>ok</title>", "utf8");

    child = spawn(
      process.execPath,
      [
        path.resolve(process.cwd(), "server/server.mjs"),
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--dataDir",
        dataDir,
        "--distDir",
        distDir,
        "--strictPort",
      ],
      {
        stdio: "ignore",
        env: {
          ...process.env,
          HOST: "127.0.0.1",
          PORT: String(port),
          THINGSTEAD_QUIET_SEED_REPO_EVIDENCE_ROOT: repoEvidenceRoot,
          THINGSTEAD_QUIET_SEED_THINGSPACE_ROOT: thingspaceRoot,
        },
      }
    );

    await waitForOk(`${baseUrl}/api/health`);
  }, 60_000);

  afterAll(async () => {
    try {
      if (child && !child.killed) child.kill("SIGTERM");
    } finally {
      child = null;
    }
    if (tmpRoot) await fs.rm(tmpRoot, { recursive: true, force: true });
  });

  it("POST /api/sovereignty/quiet-seed-demo writes proof artifacts to repo evidence and Thingspace", async () => {
    const res = await fetch(`${baseUrl}/api/sovereignty/quiet-seed-demo`, {
      method: "POST",
      headers: JSON_WRITE_HEADERS,
    });
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.brief.signer).toBe("quiet-seed-user@local");
    expect(body.brief.planHash).toMatch(/^[a-f0-9]{64}$/);
    expect(body.thingspace.ok).toBe(true);
    await expect(fs.stat(path.join(repoEvidenceRoot, "signed-plan.json"))).resolves.toBeTruthy();
    await expect(fs.stat(path.join(thingspaceRoot, "resulting-summary.md"))).resolves.toBeTruthy();
  });

  it("GET /api/sovereignty/quiet-seed-demo returns the generated brief without rewriting artifacts", async () => {
    const res = await fetch(`${baseUrl}/api/sovereignty/quiet-seed-demo`);
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.brief.title).toBe("Daily Intake -> Signed Plan -> Executed Outcome -> Archived Proof");
    expect(body.repoEvidenceRoot).toBe(repoEvidenceRoot);
    expect(body.thingspaceRoot).toBe(thingspaceRoot);
  });

  it("GET /api/sovereignty/quiet-seed-demo fails closed when checked-in evidence JSON is corrupt", async () => {
    await fs.mkdir(repoEvidenceRoot, { recursive: true });
    await fs.writeFile(path.join(repoEvidenceRoot, "sovereignty-brief.json"), "{not-json", "utf8");

    const res = await fetch(`${baseUrl}/api/sovereignty/quiet-seed-demo`);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      ok: false,
      error: "BRIEF_READ_FAILED",
      repoEvidenceRoot,
      thingspaceRoot,
    });
  });

  it("rejects quiet-seed writes without the trusted write-intent header", async () => {
    const res = await fetch(`${baseUrl}/api/sovereignty/quiet-seed-demo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "WRITE_INTENT_REQUIRED" });
  });
});
