import { validatePhaseStructure } from "../validationUtils.js";

const AAT_PHASE_NAMES = Object.freeze([
  "agent charter",
  "context surface",
  "interface contracts",
  "capability mapping",
  "agent validation",
  "orchestration",
  "runtime integrity",
]);

export function validateAatProfile(project, ctx = {}) {
  validatePhaseStructure(project, ctx, {
    expectedCount: 7,
    canonicalNames: AAT_PHASE_NAMES,
    label: "Agent Automation Track",
  });
}
