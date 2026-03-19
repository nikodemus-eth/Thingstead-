import { describe, it, expect } from "vitest";
import {
  getRationaleGuidance,
  RATIONALE_BASELINE,
  WAIVER_GUIDANCE,
  GATE_DECISION_GUIDANCE,
} from "./rationaleGuidance.js";

describe("rationaleGuidance", () => {
  describe("RATIONALE_BASELINE", () => {
    it("has all three guidance blocks", () => {
      expect(RATIONALE_BASELINE.why).toBeTruthy();
      expect(RATIONALE_BASELINE.goodLooksLike).toBeTruthy();
      expect(RATIONALE_BASELINE.gateText).toBeTruthy();
    });
  });

  describe("WAIVER_GUIDANCE", () => {
    it("has all three guidance blocks", () => {
      expect(WAIVER_GUIDANCE.why).toBeTruthy();
      expect(WAIVER_GUIDANCE.goodLooksLike).toBeTruthy();
      expect(WAIVER_GUIDANCE.gateText).toBeTruthy();
    });
  });

  describe("GATE_DECISION_GUIDANCE", () => {
    it("has all three guidance blocks", () => {
      expect(GATE_DECISION_GUIDANCE.why).toBeTruthy();
      expect(GATE_DECISION_GUIDANCE.goodLooksLike).toBeTruthy();
      expect(GATE_DECISION_GUIDANCE.gateText).toBeTruthy();
    });
  });

  describe("getRationaleGuidance", () => {
    it("returns baseline when no templateId or sectionId", () => {
      expect(getRationaleGuidance()).toBe(RATIONALE_BASELINE);
      expect(getRationaleGuidance(null, null)).toBe(RATIONALE_BASELINE);
      expect(getRationaleGuidance("", "")).toBe(RATIONALE_BASELINE);
    });

    it("returns baseline for unknown template/section", () => {
      expect(getRationaleGuidance("nonexistent", "unknown")).toBe(RATIONALE_BASELINE);
    });

    it("returns AAT section override for known template+section", () => {
      const guidance = getRationaleGuidance("aat.agent-charter.v1", "authority-model");
      expect(guidance).not.toBe(RATIONALE_BASELINE);
      expect(guidance.why).toContain("authority boundaries");
      expect(guidance.gateText).toContain("block approval");
    });

    it("returns different content for different sections of the same template", () => {
      const identity = getRationaleGuidance("aat.agent-charter.v1", "identity");
      const constraints = getRationaleGuidance("aat.agent-charter.v1", "constraints");
      expect(identity.why).not.toBe(constraints.why);
    });

    it("returns AAT overrides for all 11 templates", () => {
      const templateSections = [
        ["aat.agent-charter.v1", "identity"],
        ["aat.policy-card.v1", "tool-permissions"],
        ["aat.context-surface.v1", "approved-sources"],
        ["aat.interface-contract.v1", "input-schema"],
        ["aat.capability-map.v1", "capabilities"],
        ["aat.inference-routing.v1", "routing-rules"],
        ["aat.validation-plan.v1", "test-class-requirements"],
        ["aat.adversarial-test-pack.v1", "test-definitions"],
        ["aat.orchestration-graph.v1", "failure-behavior"],
        ["aat.deployment-profile.v1", "activation-gate"],
        ["aat.runtime-integrity-profile.v1", "drift-detection"],
      ];

      for (const [templateId, sectionId] of templateSections) {
        const guidance = getRationaleGuidance(templateId, sectionId);
        expect(guidance).not.toBe(RATIONALE_BASELINE);
        expect(guidance.why.length).toBeGreaterThan(20);
        expect(guidance.goodLooksLike.length).toBeGreaterThan(20);
        expect(guidance.gateText.length).toBeGreaterThan(20);
      }
    });

    it("falls back to baseline for known template but unknown section", () => {
      const guidance = getRationaleGuidance("aat.agent-charter.v1", "nonexistent-section");
      expect(guidance).toBe(RATIONALE_BASELINE);
    });

    it("all guidance objects are frozen", () => {
      const guidance = getRationaleGuidance("aat.agent-charter.v1", "authority-model");
      expect(() => { guidance.why = "tampered"; }).toThrow();
    });
  });
});
