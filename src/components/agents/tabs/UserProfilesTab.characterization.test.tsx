import { profilesDb, profileRows } from "./UserProfilesTab.test-fixture";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { UserProfilesTab } from "./UserProfilesTab";

const agent = { id: "agent-a" } as never;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  profilesDb.calls.length = 0;
  profilesDb.tenantId = "tenant-a";
  profilesDb.fail = "";
  profilesDb.rows = structuredClone(profileRows);
});
afterEach(() => vi.useRealTimers());

/** Wait until the call log stops growing, then return a copy. */
async function settled() {
  let n = -1;
  while (n !== profilesDb.calls.length) {
    n = profilesDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
  return profilesDb.calls.slice();
}

/** The markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

async function renderTab() {
  const view = render(withTestQuery(<UserProfilesTab agent={agent} />));
  await screen.findByText("דנה");
  await settled();
  profilesDb.calls.length = 0;
  return view;
}

const field = (i: number) =>
  screen.getByRole("dialog").querySelectorAll("input, textarea")[
    i
  ] as HTMLElement;
const saveBtn = () => screen.getByRole("button", { name: "שמור" });

describe("UserProfilesTab characterization", () => {
  it("renders the list, then the empty and loading states", async () => {
    const { container, unmount } = await renderTab();
    expect(html(container)).toMatchSnapshot();
    unmount();
    profilesDb.rows = [];
    const empty = render(withTestQuery(<UserProfilesTab agent={agent} />));
    expect(html(empty.container)).toMatchSnapshot();
    await screen.findByText(/אין פרופילים/);
    expect(html(empty.container)).toMatchSnapshot();
  });

  it("edits a profile, rejects bad JSON, and reports a failed save", async () => {
    await renderTab();
    fireEvent.click(screen.getByText("דנה"));
    expect(html(screen.getByRole("dialog"))).toMatchSnapshot();
    fireEvent.change(field(1), { target: { value: "" } });
    fireEvent.change(field(2), { target: { value: "{bad" } });
    fireEvent.click(saveBtn());
    profilesDb.fail = "update";
    fireEvent.change(field(2), { target: { value: '{"notes":"x"}' } });
    fireEvent.click(saveBtn());
    await settled();
    profilesDb.fail = "";
    fireEvent.click(saveBtn());
    expect(await settled()).toMatchSnapshot();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("creates a profile", async () => {
    await renderTab();
    fireEvent.click(screen.getByRole("button", { name: /חדש/ }));
    expect(saveBtn()).toBeDisabled();
    expect(html(screen.getByRole("dialog"))).toMatchSnapshot();
    fireEvent.change(field(0), { target: { value: "+972503333333" } });
    fireEvent.change(field(1), { target: { value: "רון" } });
    fireEvent.click(saveBtn());
    expect(await settled()).toMatchSnapshot();
  });

  it("refuses to save without a tenant", async () => {
    profilesDb.tenantId = null;
    await renderTab();
    fireEvent.click(screen.getByRole("button", { name: /חדש/ }));
    fireEvent.change(field(0), { target: { value: "+972503333333" } });
    fireEvent.click(saveBtn());
    expect(await settled()).toMatchSnapshot();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("deletes after confirm, and cancels edits", async () => {
    await renderTab();
    const confirm = vi.spyOn(window, "confirm");
    const trash = () =>
      screen.getAllByRole("button").filter((b) => !b.textContent);
    confirm.mockReturnValueOnce(false);
    fireEvent.click(trash()[0]);
    confirm.mockReturnValueOnce(true);
    fireEvent.click(trash()[1]);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(
      screen.getByText("+972502222222", { selector: "span.font-medium" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "ביטול" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await settled()).toMatchSnapshot();
    confirm.mockRestore();
  });
});
