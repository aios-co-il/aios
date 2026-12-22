import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { PersonaPictureMaker } from "./PersonaPictureMaker";

const state = vi.hoisted(() => ({
  draft: vi.fn(),
}));

vi.mock("@/contexts/TenantContext", () => ({
  useOptionalTenant: () => ({ currentTenantId: "tenant-a" }),
}));

vi.mock("./personaPictures", async (original) => ({
  ...(await original<typeof import("./personaPictures")>()),
  draftPersonaPictures: state.draft,
}));

describe("PersonaPictureMaker", () => {
  it("makes two pictures from the description and picks one", async () => {
    state.draft.mockResolvedValue([
      { path: "tenant-a/agent-avatars/personas/drafts/1.png", url: "u1" },
      { path: "tenant-a/agent-avatars/personas/drafts/2.png", url: "u2" },
    ]);
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      withTestQuery(
        <PersonaPictureMaker
          persona={null}
          imagePath={null}
          onChange={onChange}
        />,
      ),
    );
    await user.type(screen.getByLabelText(/תארו אותה/), "שיער כתום");
    await user.click(screen.getByRole("button", { name: /צור תמונה/ }));
    expect(state.draft).toHaveBeenCalledWith("tenant-a", "שיער כתום");
    await user.click(await screen.findByRole("button", { name: "אפשרות 2" }));
    expect(onChange).toHaveBeenCalledWith(
      "tenant-a/agent-avatars/personas/drafts/2.png",
    );
  });
});
