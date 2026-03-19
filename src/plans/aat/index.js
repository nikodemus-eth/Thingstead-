import aatPlan from "../../data/aat-template.json";
import { GovernanceTrack } from "../../kernel/governanceTracks.js";
import { buildProjectFromTemplate } from "../buildUtils.js";

export const AAT_PLAN_ID = "aat";
export const AAT_PLAN_VERSION = "0.1.0";

export function buildNewAatProject(name, deviceId, governanceMode = "team") {
  return buildProjectFromTemplate({
    template: aatPlan,
    planId: AAT_PLAN_ID,
    planVersion: AAT_PLAN_VERSION,
    track: GovernanceTrack.AGENT_AUTOMATION,
    name,
    deviceId,
    governanceMode,
  });
}
