import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { stubResizeObserver } from "@/test/stubResizeObserver";
import { AdsCampaignPicker } from "./AdsCampaignPicker";

const campaigns = [
  { key: "c1", name: "קמפיין חורף", spend: 300 },
  { key: "c2", name: "Summer Sale", spend: 200 },
  { key: "c3", name: "קמפיין קיץ", spend: 100 },
];

/** The picker over the three campaigns, with its change spy. */
function renderPicker(value: string | null = null) {
  const onChange = vi.fn();

  render(
    <AdsCampaignPicker
      campaigns={campaigns}
      value={value}
      onChange={onChange}
    />,
  );

  return onChange;
}

/** The names of the options the open list shows. */
function optionNames() {
  return screen.getAllByRole("option").map((option) => option.textContent);
}

beforeEach(stubResizeObserver);

describe("AdsCampaignPicker", () => {
  it("is hidden with fewer than two campaigns", () => {
    render(
      <AdsCampaignPicker
        campaigns={campaigns.slice(0, 1)}
        value={null}
        onChange={() => undefined}
      />,
    );

    expect(
      screen.queryByRole("combobox", { name: "סינון לפי קמפיין" }),
    ).toBeNull();
  });

  it("shows the picked campaign's name on the trigger", () => {
    renderPicker("c3");

    expect(
      screen.getByRole("combobox", { name: "סינון לפי קמפיין" }),
    ).toHaveTextContent("קמפיין קיץ");
  });

  it("filters the list by a case-insensitive part of the name", async () => {
    const user = userEvent.setup();
    renderPicker();

    await user.click(
      screen.getByRole("combobox", { name: "סינון לפי קמפיין" }),
    );
    expect(optionNames()).toEqual([
      "כל הקמפיינים",
      "קמפיין חורף",
      "Summer Sale",
      "קמפיין קיץ",
    ]);

    await user.type(screen.getByPlaceholderText("חיפוש קמפיין..."), "קיץ");
    expect(optionNames()).toEqual(["קמפיין קיץ"]);

    await user.clear(screen.getByPlaceholderText("חיפוש קמפיין..."));
    await user.type(screen.getByPlaceholderText("חיפוש קמפיין..."), "sale");
    expect(optionNames()).toEqual(["Summer Sale"]);
  });

  it("says when no campaign matches", async () => {
    const user = userEvent.setup();
    renderPicker();

    await user.click(
      screen.getByRole("combobox", { name: "סינון לפי קמפיין" }),
    );
    await user.type(screen.getByPlaceholderText("חיפוש קמפיין..."), "xyz");

    expect(screen.getByText("לא נמצא קמפיין")).toBeInTheDocument();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("matches names only, never campaign keys", async () => {
    const user = userEvent.setup();
    renderPicker();

    await user.click(
      screen.getByRole("combobox", { name: "סינון לפי קמפיין" }),
    );
    await user.type(screen.getByPlaceholderText("חיפוש קמפיין..."), "c2");
    expect(screen.getByText("לא נמצא קמפיין")).toBeInTheDocument();

    await user.clear(screen.getByPlaceholderText("חיפוש קמפיין..."));
    await user.type(screen.getByPlaceholderText("חיפוש קמפיין..."), "קמפיין");
    expect(optionNames()).toEqual(["קמפיין חורף", "קמפיין קיץ"]);
  });

  it("opens with the picked campaign highlighted", async () => {
    const user = userEvent.setup();
    renderPicker("c3");

    await user.click(
      screen.getByRole("combobox", { name: "סינון לפי קמפיין" }),
    );

    expect(screen.getByRole("option", { name: "קמפיין קיץ" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("picks a found campaign with the keyboard", async () => {
    const user = userEvent.setup();
    const onChange = renderPicker();

    await user.click(
      screen.getByRole("combobox", { name: "סינון לפי קמפיין" }),
    );
    await user.type(screen.getByPlaceholderText("חיפוש קמפיין..."), "קמפיין");
    await user.keyboard("{ArrowDown}{Enter}");

    expect(onChange).toHaveBeenLastCalledWith("c3");
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("reports the found campaign's key, and null for every campaign", async () => {
    const user = userEvent.setup();
    const onChange = renderPicker("c1");

    await user.click(
      screen.getByRole("combobox", { name: "סינון לפי קמפיין" }),
    );
    await user.type(screen.getByPlaceholderText("חיפוש קמפיין..."), "summer");
    await user.click(screen.getByRole("option", { name: "Summer Sale" }));
    expect(onChange).toHaveBeenLastCalledWith("c2");
    expect(screen.queryByRole("option")).toBeNull();

    await user.click(
      screen.getByRole("combobox", { name: "סינון לפי קמפיין" }),
    );
    await user.click(screen.getByRole("option", { name: "כל הקמפיינים" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
