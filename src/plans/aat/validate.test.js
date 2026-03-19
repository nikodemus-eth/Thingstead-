import { describe, it, expect } from "vitest";
import { validateAatProfile } from "./validate.js";
import { buildNewAatProject } from "./index.js";

describe("AAT profile validator", () => {
  it("passes for a valid AAT project", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    const ctx = { errors: [], warnings: [] };
    validateAatProfile(project, ctx);
    expect(ctx.errors).toEqual([]);
  });

  it("fails when phase count is wrong", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    project.phases = project.phases.slice(0, 5);
    const ctx = { errors: [], warnings: [] };
    validateAatProfile(project, ctx);
    expect(ctx.errors.length).toBeGreaterThan(0);
    expect(ctx.errors[0]).toContain("exactly 7 phases");
  });

  it("fails when a phase name is wrong", () => {
    const project = buildNewAatProject("Test Agent", "test-device");
    project.phases[3].name = "Wrong Name";
    const ctx = { errors: [], warnings: [] };
    validateAatProfile(project, ctx);
    expect(ctx.errors.some((e) => e.includes("canonical phase names"))).toBe(true);
  });
});
