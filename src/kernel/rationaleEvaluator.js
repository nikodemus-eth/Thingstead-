/**
 * Thingstead Governance Kernel — Rationale quality evaluator.
 *
 * Deterministic checks for rationale content quality.
 * No AI, no heuristics — plain string validation.
 *
 * Two modes:
 * - "basic": non-empty, minimum length, not only whitespace
 * - "strict": basic + placeholder blacklist + heading-only blacklist
 */

import { countNonWhitespaceChars } from "./textMetrics.js";

// ---------------------------------------------------------------------------
// Blacklists
// ---------------------------------------------------------------------------

const PLACEHOLDER_BLACKLIST = Object.freeze([
  "n/a",
  "na",
  "none",
  "same as above",
  "because needed",
  "required",
  "ok",
  "tbd",
  "todo",
]);

const HEADING_ONLY_BLACKLIST = Object.freeze([
  "why this matters",
  "what good looks like",
  "gate readiness",
]);

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Evaluates rationale quality against a rationale_policy.
 *
 * @param {string|null|undefined} rationale - The rationale text.
 * @param {Object} rationalePolicy - The template's rationale_policy.
 * @param {boolean} rationalePolicy.required - Whether rationale is required.
 * @param {number} [rationalePolicy.min_length=0] - Minimum non-whitespace chars.
 * @param {string} [rationalePolicy.quality_mode="basic"] - "basic" or "strict".
 * @returns {{ valid: boolean, messages: string[] }}
 */
export function evaluateRationale(rationale, rationalePolicy) {
  if (!rationalePolicy) return { valid: true, messages: [] };

  const messages = [];
  const text = typeof rationale === "string" ? rationale : "";
  const trimmed = text.trim();
  const nonWhitespace = countNonWhitespaceChars(trimmed);
  const required = rationalePolicy.required === true;
  const minLength = rationalePolicy.min_length || 0;
  const mode = rationalePolicy.quality_mode || "basic";

  // Check: required but empty
  if (required && nonWhitespace === 0) {
    messages.push("Rationale is required.");
    return { valid: false, messages };
  }

  // If not required and empty, pass silently
  if (nonWhitespace === 0) return { valid: true, messages: [] };

  // Check: minimum length
  if (minLength > 0 && nonWhitespace < minLength) {
    messages.push(`Rationale is below minimum length (${nonWhitespace}/${minLength} non-whitespace chars).`);
  }

  // Check: heading-only content (always checked when non-empty)
  const normalized = trimmed.toLowerCase();
  const isHeadingOnly = HEADING_ONLY_BLACKLIST.some((heading) => {
    // Content that is ONLY one or more headings (possibly with newlines/punctuation between)
    const cleaned = normalized.replace(/[^a-z\s]/g, "").trim();
    return cleaned === heading;
  });
  if (isHeadingOnly) {
    messages.push("Rationale contains only guidance heading text, not actual rationale.");
  }

  // Strict mode additional checks
  if (mode === "strict") {
    const isPlaceholder = PLACEHOLDER_BLACKLIST.includes(normalized);
    if (isPlaceholder) {
      messages.push(`Rationale is placeholder text ("${trimmed}").`);
    }
  }

  return {
    valid: messages.length === 0,
    messages,
  };
}

/**
 * Returns a default rationale_policy for AAT artifacts.
 *
 * @param {boolean} isGateBlocking
 * @param {boolean} isHighRisk - Whether the template is high-risk (strict mode).
 * @returns {Object} rationale_policy
 */
export function defaultAatRationalePolicy(isGateBlocking, isHighRisk = false) {
  return {
    required: isGateBlocking,
    min_length: isHighRisk ? 50 : 30,
    required_for_gate_blocking: true,
    quality_mode: isHighRisk ? "strict" : "basic",
  };
}
