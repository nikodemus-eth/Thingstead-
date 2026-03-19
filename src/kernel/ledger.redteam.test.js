/**
 * Red-team tests for the append-only hash-chained ledger.
 *
 * These tests verify that the ledger detects:
 * - Tampered entries (modified payload, actor, timestamp)
 * - Chain breaks (wrong prev_hash links)
 * - Sequence manipulation (gaps, duplicates, reordering)
 * - Timestamp regression attacks
 */

import { describe, it, expect } from "vitest";
import {
  createGenesisEntry,
  appendEntry,
  verifyLedgerIntegrity,
  findDuplicateSequences,
  LedgerEventType,
} from "./ledger.js";

const GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";

describe("Ledger — tampered entry detection", () => {
  function buildChain(length = 5) {
    let result = appendEntry([], LedgerEventType.PROJECT_CREATED, { name: "Test" }, "human:alice", "2025-01-01T00:00:00Z");
    for (let i = 1; i < length; i++) {
      result = appendEntry(result.ledger, LedgerEventType.ARTIFACT_COMPLETED, { index: i }, "human:alice", `2025-01-01T00:0${i}:00Z`);
    }
    return result.ledger;
  }

  it("detects tampered payload in a mid-chain entry", () => {
    const ledger = buildChain(5);
    // Tamper with entry 2's payload
    ledger[2].payload = { index: 999, injected: true };
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
    expect(result.brokenAt).toBe(2);
    expect(result.error).toContain("Hash mismatch");
  });

  it("detects tampered actor_id in an entry", () => {
    const ledger = buildChain(3);
    ledger[1].actor_id = "human:evil";
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
    expect(result.brokenAt).toBe(1);
  });

  it("detects tampered timestamp in an entry", () => {
    const ledger = buildChain(3);
    ledger[1].timestamp = "1999-01-01T00:00:00Z";
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
    // Could break on hash mismatch OR timestamp regression
    expect(result.brokenAt).toBeLessThanOrEqual(1);
  });

  it("detects tampered event type", () => {
    const ledger = buildChain(3);
    ledger[0].type = "FAKE_EVENT";
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
    expect(result.brokenAt).toBe(0);
  });
});

describe("Ledger — chain link manipulation", () => {
  function buildChain(length = 5) {
    let result = appendEntry([], LedgerEventType.PROJECT_CREATED, {}, "human:alice", "2025-01-01T00:00:00Z");
    for (let i = 1; i < length; i++) {
      result = appendEntry(result.ledger, LedgerEventType.ARTIFACT_COMPLETED, { i }, "human:alice", `2025-01-01T00:0${i}:00Z`);
    }
    return result.ledger;
  }

  it("detects when genesis entry has non-zero prev_hash", () => {
    const ledger = buildChain(3);
    ledger[0].prev_hash = "aaaa" + GENESIS_HASH.slice(4);
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
    expect(result.brokenAt).toBe(0);
    expect(result.error).toContain("prev_hash");
  });

  it("detects when prev_hash chain is broken (entry points to wrong predecessor)", () => {
    const ledger = buildChain(5);
    // Make entry 3 point to entry 1 instead of entry 2
    ledger[3].prev_hash = ledger[1].hash;
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
    expect(result.brokenAt).toBe(3);
    expect(result.error).toContain("Chain broken");
  });

  it("detects entry deletion (sequence gap)", () => {
    const ledger = buildChain(5);
    // Remove entry at index 2
    ledger.splice(2, 1);
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
    // Entry at position 2 now has sequence=3 instead of expected 2
    expect(result.error).toContain("Sequence gap");
  });

  it("detects entry insertion (duplicate sequence)", () => {
    const ledger = buildChain(3);
    // Insert a copy of entry 1 between entries 1 and 2
    const fake = { ...ledger[1] };
    ledger.splice(2, 0, fake);
    const duplicates = findDuplicateSequences(ledger);
    expect(duplicates.length).toBeGreaterThan(0);
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
  });

  it("detects entry reordering (swapped entries)", () => {
    const ledger = buildChain(5);
    // Swap entries 2 and 3
    [ledger[2], ledger[3]] = [ledger[3], ledger[2]];
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(false);
  });
});

describe("Ledger — timestamp invariant enforcement", () => {
  it("rejects appending an entry with timestamp before previous entry", () => {
    const { ledger } = appendEntry([], LedgerEventType.PROJECT_CREATED, {}, "human:alice", "2025-06-01T12:00:00Z");
    expect(() => {
      appendEntry(ledger, LedgerEventType.ARTIFACT_COMPLETED, {}, "human:alice", "2025-01-01T00:00:00Z");
    }).toThrow(/timestamp violation/i);
  });

  it("allows same timestamp (non-decreasing, not strictly increasing)", () => {
    const ts = "2025-06-01T12:00:00Z";
    const { ledger } = appendEntry([], LedgerEventType.PROJECT_CREATED, {}, "human:alice", ts);
    // Same timestamp should be allowed
    const result = appendEntry(ledger, LedgerEventType.ARTIFACT_COMPLETED, {}, "human:alice", ts);
    expect(result.ledger).toHaveLength(2);
  });

  it("detects timestamp regression during verification", () => {
    const { ledger } = appendEntry([], LedgerEventType.PROJECT_CREATED, {}, "human:alice", "2025-06-01T12:00:00Z");
    const result = appendEntry(ledger, LedgerEventType.ARTIFACT_COMPLETED, {}, "human:alice", "2025-06-01T13:00:00Z");

    // Directly tamper with the timestamp of entry 1 to be before entry 0
    result.ledger[1].timestamp = "2025-01-01T00:00:00Z";

    const verification = verifyLedgerIntegrity(result.ledger);
    expect(verification.valid).toBe(false);
    // Tampering with timestamp also changes the hash, so hash mismatch
    // is detected first. This is correct — the hash catches all tampering.
    expect(
      verification.error.includes("Timestamp regression") ||
      verification.error.includes("Hash mismatch")
    ).toBe(true);
  });
});

describe("Ledger — empty and edge-case inputs", () => {
  it("verifies an empty ledger as valid", () => {
    const result = verifyLedgerIntegrity([]);
    expect(result.valid).toBe(true);
    expect(result.entries).toBe(0);
  });

  it("verifies null/undefined ledger as valid (empty)", () => {
    expect(verifyLedgerIntegrity(null).valid).toBe(true);
    expect(verifyLedgerIntegrity(undefined).valid).toBe(true);
  });

  it("creates genesis entry with fallback values for missing args", () => {
    const entry = createGenesisEntry(LedgerEventType.PROJECT_CREATED);
    expect(entry.sequence).toBe(0);
    expect(entry.prev_hash).toBe(GENESIS_HASH);
    expect(entry.actor_id).toBe("unknown");
    expect(entry.payload).toEqual({});
    expect(entry.hash).toHaveLength(64);
  });

  it("handles special characters in payload without corruption", () => {
    const payload = {
      name: 'Project "with" <special> & chars\nnewline\ttab',
      unicode: "\u0000\uFFFF\uD83D\uDE00", // null char, max BMP, emoji
    };
    const { ledger, entry } = appendEntry(
      [], LedgerEventType.PROJECT_CREATED, payload, "human:alice", "2025-01-01T00:00:00Z"
    );
    expect(entry.payload).toEqual(payload);
    const result = verifyLedgerIntegrity(ledger);
    expect(result.valid).toBe(true);
  });
});
