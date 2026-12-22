import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  MiniMePackContext,
  OrgMiniMePackContext,
} from "@/components/carmen/MiniMe/miniMePack";
import { PersonaLook } from "@/components/carmen/personas/PersonaLook";
import { StylePreview } from "./StylePreview";

vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ image: null, custom: false }),
}));

/** The user picked לילו (her pack shows in chat); the org keeps the classic pack. */
function withPacks(children: React.ReactNode) {
  return (
    <OrgMiniMePackContext.Provider value="classic">
      <MiniMePackContext.Provider value="lilo">
        {children}
      </MiniMePackContext.Provider>
    </OrgMiniMePackContext.Provider>
  );
}

function packs(container: HTMLElement) {
  return [...container.querySelectorAll("img")].map((img) =>
    img.getAttribute("src")?.includes("/minime-packs/lilo/") ? "lilo" : "other",
  );
}

describe("org-wide previews", () => {
  it("previews the Mini Me style in the org's pack, not the user's character", () => {
    const { container } = render(withPacks(<StylePreview style="minime" />));
    expect(packs(container).length).toBeGreaterThan(0);
    expect(packs(container)).not.toContain("lilo");
  });

  it("previews a created Mini Me character in the org's pack, and לילו in hers", () => {
    const created = render(withPacks(<PersonaLook look="minime" />));
    const lilo = render(
      withPacks(<PersonaLook look="minime" builtinKey="lilo" />),
    );
    expect(packs(created.container)).toEqual(["other"]);
    expect(packs(lilo.container)).toEqual(["lilo"]);
  });
});
