import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SystemSection } from "./SystemSection";

describe("SystemSection", () => {
  beforeAll(() => {
    // jsdom has no IntersectionObserver, which Reveal uses to fade content in.
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  it("opens on the leads module", () => {
    render(<SystemSection />);

    expect(screen.getByText("מה קורה כשנכנס ליד?")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "לידים ו-CRM" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("shows the chosen module's question, answer and demo screen", async () => {
    const user = userEvent.setup();
    render(<SystemSection />);

    await user.click(screen.getByRole("tab", { name: "אוטומציות" }));

    expect(screen.getByText("מה זה אומר, אוטומציות?")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "המחשה של מסך אוטומציות במערכת" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("מה קורה כשנכנס ליד?")).not.toBeInTheDocument();
  });

  it("moves between modules with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<SystemSection />);

    await user.tab();
    await user.keyboard("{ArrowLeft}");

    const second = screen.getAllByRole("tab")[1];
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName(
      second.textContent ?? "",
    );

    await user.keyboard("{ArrowRight}{ArrowRight}");

    expect(screen.getAllByRole("tab").at(-1)).toHaveFocus();
  });
});
