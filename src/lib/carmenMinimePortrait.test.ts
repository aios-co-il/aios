import { describe, expect, it } from "vitest";
import { prefersMiniMePortraitOverPack } from "./carmenMinimePortrait";

describe("prefersMiniMePortraitOverPack", () => {
  it("prefers signed uploads over pack art", () => {
    expect(
      prefersMiniMePortraitOverPack(
        "https://storage.example/signed.webp",
        true,
      ),
    ).toBe(true);
  });

  it("keeps pack and built-in URLs on the Mini Me render path", () => {
    expect(
      prefersMiniMePortraitOverPack("/brand/minime-packs/lilo/cfo.webp", true),
    ).toBe(false);
    expect(
      prefersMiniMePortraitOverPack(
        "/brand/carmen/skins/campaigner.webp",
        true,
      ),
    ).toBe(false);
    expect(
      prefersMiniMePortraitOverPack("https://storage.example/signed.webp"),
    ).toBe(false);
  });
});
