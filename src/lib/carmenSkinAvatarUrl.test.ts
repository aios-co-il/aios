import { describe, expect, it } from "vitest";
import {
  CLASSIC_MINIME_PACK,
  LILO_MINIME_PACK,
} from "../../supabase/functions/_shared/carmen/minime-packs";
import { resolveCarmenSkinAvatarUrl } from "./carmenSkinAvatarUrl";

const LILO_CFO = "/brand/minime-packs/lilo/cfo.webp";
const CLASSIC_CFO = "/brand/carmen/skins/finance.webp";

describe("resolveCarmenSkinAvatarUrl", () => {
  it("uses לילו only when the effective style is minime", () => {
    expect(
      resolveCarmenSkinAvatarUrl("minime", LILO_MINIME_PACK, "cfo", "כספים"),
    ).toBe(LILO_CFO);
    expect(
      resolveCarmenSkinAvatarUrl("orbs", LILO_MINIME_PACK, "cfo", "כספים"),
    ).toBe(CLASSIC_CFO);
    expect(
      resolveCarmenSkinAvatarUrl("character", LILO_MINIME_PACK, "cfo", "כספים"),
    ).toBe(CLASSIC_CFO);
  });

  it("leaves marketing_manager without a built-in portrait for Mini Me render", () => {
    expect(
      resolveCarmenSkinAvatarUrl(
        "minime",
        CLASSIC_MINIME_PACK,
        "marketing_manager",
        "מנהלת שיווק",
      ),
    ).toBeUndefined();
  });

  it("ignores pack when classic pack is selected", () => {
    expect(
      resolveCarmenSkinAvatarUrl("minime", CLASSIC_MINIME_PACK, "cfo", "כספים"),
    ).toBe(CLASSIC_CFO);
  });

  it("keeps org uploads ahead of pack art", () => {
    const upload = "https://storage.example/tenant/skins/cfo.webp";
    expect(
      resolveCarmenSkinAvatarUrl(
        "minime",
        LILO_MINIME_PACK,
        "cfo",
        "כספים",
        upload,
      ),
    ).toBe(upload);
  });
});
