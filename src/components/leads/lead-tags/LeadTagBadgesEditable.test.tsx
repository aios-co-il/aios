import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LeadTagBadgesEditable } from "./LeadTagBadgesEditable";

const mutate = vi.fn();

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("./useRemoveLeadTag", () => ({
  useRemoveLeadTag: () => ({ mutate, isPending: false }),
}));

const longName = "קמפיין לידים חדש 24 יוני 2025 - רואי חשבון";
const tags = [
  { id: "t1", name: "רואה חשבון", color: "#eab308" },
  { id: "t2", name: longName, color: "#8B5CF6" },
];

function renderLeadTags() {
  render(
    <LeadTagBadgesEditable
      leadId="lead-1"
      allTags={tags}
      tagIds={["t1", "t2"]}
    />,
  );
  return userEvent.setup();
}

describe("LeadTagBadgesEditable", () => {
  it("writes a tag in theme text, not in the tag's own colour", () => {
    renderLeadTags();

    const chip = screen.getByTitle("רואה חשבון");
    expect(chip.style.color).toBe("");
    expect(chip.className).toContain("text-foreground");
  });

  it("cuts a long tag name and shows it whole on hover", () => {
    renderLeadTags();

    const chip = screen.getByTitle(longName);
    expect(chip.className).toContain("max-w-[10rem]");
    expect(screen.getByText(longName).className).toContain("truncate");
  });

  it("removes a tag from its ✕", async () => {
    const user = renderLeadTags();

    await user.click(
      screen.getByRole("button", { name: "הסר תגית רואה חשבון" }),
    );

    expect(mutate).toHaveBeenCalledWith("t1");
  });
});
