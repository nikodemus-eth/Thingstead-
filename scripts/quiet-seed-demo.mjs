#!/usr/bin/env node
import { runQuietSeedDemo } from "../server/quiet-seed-demo.mjs";

const result = await runQuietSeedDemo();

console.log(`quiet-seed demo archived: ${result.brief.planHash}`);
console.log(`repo evidence: ${result.repoEvidenceRoot}`);
console.log(`thingspace: ${result.thingspaceRoot}`);
console.log(`acceptability: ${result.brief.acceptabilityTier}`);
