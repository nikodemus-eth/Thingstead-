import { buildWriteIntentHeaders } from "./writeIntent.js";

const API = "/api/sovereignty/quiet-seed-demo";

export async function fetchQuietSeedBrief() {
  try {
    const res = await fetch(API);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function runQuietSeedProof() {
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: buildWriteIntentHeaders({ "Content-Type": "application/json" }),
    });
    if (!res.ok) return { ok: false, error: `HTTP_${res.status}` };
    return await res.json();
  } catch {
    return { ok: false, error: "NETWORK_ERROR" };
  }
}
