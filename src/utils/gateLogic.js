/**
 * Shared gate-readiness logic — thin wrapper around the governance kernel.
 * Used by GoNoGoDecision, GateOverview, and PhaseNav.
 */
import { getTemplateForArtifact } from "./templateHelpers.js";
import {
  isGateReady as kernelIsGateReady,
  getTrackPolicy,
} from "../kernel/index.js";

export function isGateReady(phase, project = null) {
  const policy = project?.policy ?? null;
  const trackPolicy = project?.track ? getTrackPolicy(project.track) : null;
  return kernelIsGateReady(phase, getTemplateForArtifact, policy, trackPolicy, project);
}
