import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectRouteGroups } from "./ProjectRouteGroups";

const state = vi.hoisted(() => ({
  connection: undefined as { connected: boolean } | undefined,
}));

vi.mock("./useGroupConnection", () => ({
  useGroupConnection: () => ({ data: state.connection }),
}));
vi.mock("./useOrgGroups", () => ({
  useOrgGroups: () => ({
    data: [
      { group_chat_id: "1@g.us", group_name: "קבוצה ראשונה" },
      { group_chat_id: "2@g.us", group_name: "קבוצה שנייה" },
    ],
  }),
}));

describe("ProjectRouteGroups", () => {
  const onChange = vi.fn();

  /** The picker of a project that answers these groups. */
  function show(selected: Array<string>) {
    return render(
      <ProjectRouteGroups
        tenantId="tenant"
        selected={selected}
        onChange={onChange}
      />,
    );
  }

  beforeEach(() => {
    onChange.mockReset();
    state.connection = { connected: false };
  });

  it("adds a group by search while the org has no group connection", async () => {
    const user = userEvent.setup();
    show(["1@g.us"]);
    await user.type(screen.getByPlaceholderText("חיפוש קבוצה לפי שם"), "שנייה");
    await user.click(screen.getByLabelText("קבוצה שנייה"));
    expect(onChange).toHaveBeenCalledWith(["1@g.us", "2@g.us"]);
  });

  it("only removes groups once the org has a group connection", async () => {
    state.connection = { connected: true };
    const user = userEvent.setup();
    show(["1@g.us"]);
    expect(screen.queryByPlaceholderText("חיפוש קבוצה לפי שם")).toBeNull();
    await user.click(screen.getByLabelText("קבוצה ראשונה"));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
