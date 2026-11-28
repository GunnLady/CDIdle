import { describe, expect, it } from "vitest";
import { genderedVariantIndex, normalizeHeroVariant } from "../../src/assets/normalizedHeroPortraits";

describe("hero sprite variant helpers", () => {
  it("wraps any persisted variant into the sprite range, negatives included", () => {
    expect([0, 9, 10, 19, -1, -10, -11].map((variant) => normalizeHeroVariant(variant, 10)))
      .toEqual([0, 9, 0, 9, 9, 0, 9]);
  });

  it("indexes female sprites first, then male sprites", () => {
    expect(genderedVariantIndex("Female", 0, 10)).toBe(0);
    expect(genderedVariantIndex("Female", 13, 10)).toBe(3);
    expect(genderedVariantIndex("Male", 0, 10)).toBe(10);
    expect(genderedVariantIndex("Male", -1, 10)).toBe(19);
  });
});
