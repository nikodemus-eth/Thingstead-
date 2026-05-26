import { CPMAI_PLAN_ID, CPMAI_PLAN_VERSION, buildNewCpmaiProject } from "./cpmai/index.js";
import { validateCpmaiProfile } from "./cpmai/validate.js";
import { AIPO_PLAN_ID, AIPO_PLAN_VERSION, buildNewAipoProject } from "./aipo-governance/index.js";
import { validateAipoProfile } from "./aipo-governance/validate.js";
import { PMI_WATERFALL_PLAN_ID, PMI_WATERFALL_PLAN_VERSION, buildNewWaterfallProject } from "./pmi-waterfall/index.js";
import { validateWaterfallProfile } from "./pmi-waterfall/validate.js";
import { PMI_AGILE_PLAN_ID, PMI_AGILE_PLAN_VERSION, buildNewAgileProject } from "./pmi-agile/index.js";
import { validateAgileProfile } from "./pmi-agile/validate.js";
import { AAT_PLAN_ID, AAT_PLAN_VERSION, buildNewAatProject } from "./aat/index.js";
import { validateAatProfile } from "./aat/validate.js";
import {
  THINGSTEAD_HGFS_PLAN_ID,
  THINGSTEAD_HGFS_PLAN_VERSION,
  buildNewHgfsProject,
} from "./thingstead-hgfs/index.js";
import { validateHgfsProfile } from "./thingstead-hgfs/validate.js";
import { loadPlanDefinition, getRegisteredPlanIds } from "./loader.js";
import { validatePlan } from "./schema.js";

export const PLAN_REGISTRY = Object.freeze({
  [CPMAI_PLAN_ID]: Object.freeze({
    id: CPMAI_PLAN_ID,
    version: CPMAI_PLAN_VERSION,
    buildNewProject: buildNewCpmaiProject,
    validateProfile: validateCpmaiProfile,
  }),
  [AIPO_PLAN_ID]: Object.freeze({
    id: AIPO_PLAN_ID,
    version: AIPO_PLAN_VERSION,
    buildNewProject: buildNewAipoProject,
    validateProfile: validateAipoProfile,
  }),
  [PMI_WATERFALL_PLAN_ID]: Object.freeze({
    id: PMI_WATERFALL_PLAN_ID,
    version: PMI_WATERFALL_PLAN_VERSION,
    buildNewProject: buildNewWaterfallProject,
    validateProfile: validateWaterfallProfile,
  }),
  [PMI_AGILE_PLAN_ID]: Object.freeze({
    id: PMI_AGILE_PLAN_ID,
    version: PMI_AGILE_PLAN_VERSION,
    buildNewProject: buildNewAgileProject,
    validateProfile: validateAgileProfile,
  }),
  [AAT_PLAN_ID]: Object.freeze({
    id: AAT_PLAN_ID,
    version: AAT_PLAN_VERSION,
    buildNewProject: buildNewAatProject,
    validateProfile: validateAatProfile,
  }),
  [THINGSTEAD_HGFS_PLAN_ID]: Object.freeze({
    id: THINGSTEAD_HGFS_PLAN_ID,
    version: THINGSTEAD_HGFS_PLAN_VERSION,
    buildNewProject: buildNewHgfsProject,
    validateProfile: validateHgfsProfile,
  }),
});

export function getPlan(planId) {
  const key = typeof planId === "string" ? planId.trim() : "";
  return PLAN_REGISTRY[key] || null;
}

/**
 * Returns all loaded plan definitions (structural metadata, not builder functions).
 * @returns {Record<string, object>}
 */
export function loadAllPlans() {
  const results = {};
  for (const planId of getRegisteredPlanIds()) {
    const def = loadPlanDefinition(planId);
    if (def && validatePlan(def).ok) {
      results[planId] = def;
    }
  }
  return results;
}

/**
 * Alias for getPlan — symmetric naming with loadAllPlans.
 * @param {string} planId
 * @returns {object | null}
 */
export function getPlanById(planId) {
  return getPlan(planId);
}
