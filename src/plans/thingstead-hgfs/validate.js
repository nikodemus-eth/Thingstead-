import { validatePhaseStructure } from "../validationUtils.js";

const HGFS_PHASE_NAMES = Object.freeze([
  "intake & shaping",
  "betting & governance epic",
  "execution flow",
  "inference & artifact generation",
  "review & approval",
  "cycle close & cool-down",
]);

export function validateHgfsProfile(project, ctx = {}) {
  validatePhaseStructure(project, ctx, {
    expectedCount: 6,
    canonicalNames: HGFS_PHASE_NAMES,
    label: "Thingstead HGFS",
  });

  const errors = ctx.errors || [];
  ctx.errors = errors;
  const hgfs = project?.hgfs;
  if (!hgfs || typeof hgfs !== "object") {
    errors.push("Thingstead HGFS profile requires project.hgfs state.");
    return;
  }
  if (hgfs.contract_id !== "DASL-THINGSTEAD-INTENT-001") {
    errors.push("Thingstead HGFS profile requires DASL-THINGSTEAD-INTENT-001 contract id.");
  }
  const appetite = hgfs.intent?.appetite_weeks;
  if (appetite != null && (!Number.isInteger(Number(appetite)) || Number(appetite) < 1 || Number(appetite) > 6)) {
    errors.push("Thingstead HGFS appetite must be an integer from 1 to 6 weeks.");
  }
}
