import { describe, expect, it } from "vitest";

import { WRITE_INTENT_HEADER, WRITE_INTENT_VALUE, buildWriteIntentHeaders } from "./writeIntent.js";

describe("write intent headers", () => {
  it("adds the governed write-intent header while preserving caller headers", () => {
    expect(buildWriteIntentHeaders({ "Content-Type": "application/json" })).toEqual({
      "Content-Type": "application/json",
      [WRITE_INTENT_HEADER]: WRITE_INTENT_VALUE,
    });
  });

  it("overrides any caller-supplied write intent value", () => {
    expect(buildWriteIntentHeaders({ [WRITE_INTENT_HEADER]: "forged" })).toEqual({
      [WRITE_INTENT_HEADER]: WRITE_INTENT_VALUE,
    });
  });
});
