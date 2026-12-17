import { describe, expect, it } from "vitest";
import { CLASSIC_MINIME_PACK } from "../../supabase/functions/_shared/carmen/minime-packs";
import { buildVisibleCarmenSkins } from "./carmenVisibleSkins";

describe("buildVisibleCarmenSkins", () => {
  it("does not fall back to illustrated Carmen for marketing_manager in Mini Me", () => {
    const visible = buildVisibleCarmenSkins([], "minime", CLASSIC_MINIME_PACK);
    const marketing = visible.find((s) => s.slug === "marketing_manager");
    expect(marketing?.avatarUrl).toBeUndefined();
    expect(marketing?.hasSkinUpload).toBeFalsy();
  });
});
