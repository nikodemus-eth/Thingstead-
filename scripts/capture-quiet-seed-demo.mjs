#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright-core";

const root = process.cwd();
const evidenceDir = path.join(root, "evidence/quiet-seed-demo");
const port = Number(process.env.PORT || 4283);
const baseUrl = `http://127.0.0.1:${port}`;

function runChecked(cmd, args) {
  const result = spawnSync(cmd, args, { stdio: "inherit", cwd: root, env: process.env });
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed with exit ${result.status}`);
  }
}

async function waitForServer() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // keep polling
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Server did not become ready at ${baseUrl}`);
}

await mkdir(evidenceDir, { recursive: true });
runChecked("npm", ["run", "build"]);

const child = spawn(
  process.execPath,
  ["server/server.mjs", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
  { cwd: root, stdio: "inherit", env: process.env }
);

try {
  await waitForServer();
  const videoDir = path.join(evidenceDir, ".video");
  await rm(videoDir, { recursive: true, force: true });
  await mkdir(videoDir, { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    recordVideo: { dir: videoDir, size: { width: 1440, height: 1000 } },
  });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/?disableLanSync=1`);
  await page.getByRole("button", { name: /sovereignty brief/i }).click();
  await page.getByRole("button", { name: /run demo/i }).click();
  await page.getByText("quiet-seed-user@local").waitFor();
  await page.screenshot({ path: path.join(evidenceDir, "ui-path.png"), fullPage: true });
  const video = page.video();
  await context.close();
  await browser.close();

  const webmPath = await video.path();
  const rawVideoPath = path.join(evidenceDir, "quiet-seed-demo.webm");
  await copyFile(webmPath, rawVideoPath);

  const ffmpeg = "/opt/homebrew/bin/ffmpeg";
  if (existsSync(ffmpeg)) {
    runChecked(ffmpeg, [
      "-y",
      "-i",
      rawVideoPath,
      "-t",
      "120",
      "-movflags",
      "+faststart",
      path.join(evidenceDir, "quiet-seed-demo.mp4"),
    ]);
    runChecked(ffmpeg, [
      "-y",
      "-i",
      rawVideoPath,
      "-vf",
      "fps=6,scale=960:-1:flags=lanczos",
      "-t",
      "20",
      path.join(evidenceDir, "quiet-seed-demo.gif"),
    ]);
  }
} finally {
  child.kill("SIGTERM");
}
