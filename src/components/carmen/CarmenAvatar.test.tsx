import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CarmenAvatar } from "./CarmenAvatar";
import { MiniMePackContext } from "./MiniMe/miniMePack";
import { LILO_MINIME_PACK } from "../../../supabase/functions/_shared/carmen/minime-packs";

vi.mock("@/hooks/useCarmenAvatarStyle", () => ({
  useCarmenAvatarStyle: () => ({ style: "minime" }),
}));

describe("CarmenAvatar minime", () => {
  it("shows an org upload instead of the active pack render", () => {
    const upload = "https://storage.example/custom-cfo.webp";
    const { container } = render(
      <MiniMePackContext.Provider value={LILO_MINIME_PACK}>
        <CarmenAvatar skin="cfo" image={upload} custom name="כספים" />
      </MiniMePackContext.Provider>,
    );

    const portrait = container.querySelector(".carmen-portrait img");
    expect(portrait).toHaveAttribute("src", upload);
    expect(container.querySelector(".mini-me")).toBeNull();
  });

  it("keeps pack Mini Me when there is no custom upload", () => {
    const { container } = render(
      <MiniMePackContext.Provider value={LILO_MINIME_PACK}>
        <CarmenAvatar skin="cfo" name="כספים" />
      </MiniMePackContext.Provider>,
    );

    expect(container.querySelector(".mini-me")).toBeInTheDocument();
    expect(container.querySelector(".carmen-portrait")).toBeNull();
  });
});
