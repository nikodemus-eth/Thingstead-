import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchQuietSeedBrief, runQuietSeedProof } from "./sovereigntyDemoBridge.js";
import { WRITE_INTENT_HEADER, WRITE_INTENT_VALUE } from "./writeIntent.js";

describe("sovereignty demo browser bridge", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches an existing quiet-seed brief", async () => {
    const payload = { ok: true, brief: { planHash: "a".repeat(64) } };
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => payload,
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchQuietSeedBrief()).resolves.toBe(payload);
    expect(fetchMock).toHaveBeenCalledWith("/api/sovereignty/quiet-seed-demo");
  });

  it("returns null when the brief fetch fails or the network throws", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    await expect(fetchQuietSeedBrief()).resolves.toBeNull();

    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new Error("offline");
    }));
    await expect(fetchQuietSeedBrief()).resolves.toBeNull();
  });

  it("runs proof generation with write intent and returns the server payload", async () => {
    const payload = { ok: true, auditLine: "line" };
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => payload,
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(runQuietSeedProof()).resolves.toBe(payload);
    expect(fetchMock).toHaveBeenCalledWith("/api/sovereignty/quiet-seed-demo", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [WRITE_INTENT_HEADER]: WRITE_INTENT_VALUE,
      },
    });
  });

  it("fails closed when proof generation returns an error status or throws", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 503 })));
    await expect(runQuietSeedProof()).resolves.toEqual({ ok: false, error: "HTTP_503" });

    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new Error("offline");
    }));
    await expect(runQuietSeedProof()).resolves.toEqual({ ok: false, error: "NETWORK_ERROR" });
  });
});
