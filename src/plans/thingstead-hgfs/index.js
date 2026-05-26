import hgfsPlan from "../../data/thingstead-hgfs-template.json";
import { createDefaultHgfsState } from "../../hgfs/hgfs.js";
import { GovernanceTrack } from "../../kernel/governanceTracks.js";
import { buildProjectFromTemplate } from "../buildUtils.js";

export const THINGSTEAD_HGFS_PLAN_ID = "thingstead-hgfs";
export const THINGSTEAD_HGFS_PLAN_VERSION = "0.1.0";

export function buildNewHgfsProject(name, deviceId, governanceMode = "team", opts = {}) {
  const project = buildProjectFromTemplate({
    template: hgfsPlan,
    planId: THINGSTEAD_HGFS_PLAN_ID,
    planVersion: THINGSTEAD_HGFS_PLAN_VERSION,
    track: GovernanceTrack.HYBRID_GOVERNANCE_FLOW,
    name,
    deviceId,
    governanceMode,
    phaseExtras: (phase) => ({ code: phase.code || `H${phase.id}` }),
  });
  const now = opts.now || project.created;
  return {
    ...project,
    created: now,
    lastModified: now,
    hgfs: createDefaultHgfsState({ projectName: name, now }),
  };
}
