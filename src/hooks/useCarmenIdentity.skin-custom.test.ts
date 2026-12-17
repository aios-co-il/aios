import { describe, expect, it } from "vitest";
import { carmenSkinHasUpload } from "./useCarmenIdentity";

describe("carmenSkinHasUpload", () => {
  it("is false when only the org main Carmen avatar exists", () => {
    expect(carmenSkinHasUpload(undefined, "https://signed/main.webp")).toBe(
      false,
    );
    expect(carmenSkinHasUpload("tenant/skins/cfo.webp", undefined)).toBe(false);
  });

  it("is true only when this skin has a signed upload URL", () => {
    expect(
      carmenSkinHasUpload(
        "tenant/skins/campaigner.webp",
        "https://signed/campaigner.webp",
      ),
    ).toBe(true);
  });
});
