import actPlan from "../../data/act-template.json";
import { GovernanceTrack } from "../../kernel/governanceTracks.js";
import { buildProjectFromTemplate } from "../buildUtils.js";

export const ACT_PLAN_ID = "act";
export const ACT_PLAN_VERSION = "0.1.0";

export function buildNewActProject(name, deviceId, governanceMode = "team") {
  return buildProjectFromTemplate({
    template: actPlan,
    planId: ACT_PLAN_ID,
    planVersion: ACT_PLAN_VERSION,
    track: GovernanceTrack.AGENT_CONTROL,
    name,
    deviceId,
    governanceMode,
    phaseExtras: (phase) => ({ code: phase.code || `T${phase.id}` }),
  });
}
