import { describe, expect, it } from "vitest";

import { diffJson, stableStringify } from "./canonicalJson.js";

describe("canonicalJson utilities", () => {
  it("delegates stable stringification to the governance kernel", () => {
    expect(stableStringify({ b: 2, a: 1 })).toBe('{"a":1,"b":2}');
  });

  it("returns no diffs for equal scalars including NaN", () => {
    expect(diffJson("same", "same")).toEqual([]);
    expect(diffJson(Number.NaN, Number.NaN)).toEqual([]);
  });

  it("reports scalar, array, object, missing-key, and length differences", () => {
    expect(diffJson(1, 2)).toEqual(["$"]);
    expect(diffJson([1], { 0: 1 })).toEqual(["$"]);
    expect(diffJson([1], [1, 2])).toEqual(["$ (len)", "$[1]"]);
    expect(diffJson({ a: 1 }, null)).toEqual(["$"]);
    expect(diffJson({ a: 1, c: 3 }, { a: 2, b: 2 })).toEqual(["$.a", "$.b", "$.c"]);
    expect(diffJson({ a: { b: 1 } }, { a: { b: 2 } })).toEqual(["$.a.b"]);
  });

  it("honors the maximum diff count while walking nested structures", () => {
    expect(diffJson({ a: 1, b: 2, c: 3 }, { a: 4, b: 5, c: 6 }, { maxDiffs: 2 }))
      .toEqual(["$.a", "$.b"]);
    expect(diffJson([1, 2, 3], [4, 5, 6], { maxDiffs: 1 })).toEqual(["$[0]"]);
    expect(diffJson({ a: 1 }, { a: 2 }, { maxDiffs: 0 })).toEqual(["$.a"]);
  });
});
