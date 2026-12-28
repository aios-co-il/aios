import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgClaudeSwitch } from "./OrgClaudeSwitch";

const state = vi.hoisted(() => ({
  row: null as { claude_byo_enabled: boolean } | null,
  readFilters: [] as Array<[string, string]>,
  writes: [] as Array<unknown>,
  writeError: null as Error | null,
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { error: state.toastError, success: vi.fn() },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: (column: string, value: string) => {
          state.readFilters.push([column, value]);
          return {
            maybeSingle: async () => ({ data: state.row, error: null }),
          };
        },
      }),
      upsert: async (row: { claude_byo_enabled: boolean }) => {
        state.writes.push(row);
        if (!state.writeError) {
          state.row = row;
        }
        return { error: state.writeError };
      },
    }),
  },
}));

function theSwitch() {
  return screen.getByRole("switch", { name: "חיבור Claude לארגון" });
}

beforeEach(() => {
  state.row = null;
  state.readFilters = [];
  state.writes = [];
  state.writeError = null;
  state.toastError.mockClear();
});

describe("OrgClaudeSwitch", () => {
  it("turns an org with no row on, for that org only", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeSwitch tenantId="tenant-a" />));
    await waitFor(() => expect(theSwitch()).toBeEnabled());
    expect(theSwitch()).not.toBeChecked();

    await user.click(theSwitch());

    await waitFor(() => expect(theSwitch()).toBeChecked());
    expect(state.readFilters[0]).toEqual(["tenant_id", "tenant-a"]);
    expect(state.writes).toEqual([
      { tenant_id: "tenant-a", claude_byo_enabled: true },
    ]);
  });

  it("turns an org off", async () => {
    const user = userEvent.setup();
    state.row = { claude_byo_enabled: true };
    render(withTestQuery(<OrgClaudeSwitch tenantId="tenant-a" />));
    await waitFor(() => expect(theSwitch()).toBeChecked());

    await user.click(theSwitch());

    await waitFor(() => expect(theSwitch()).not.toBeChecked());
    expect(state.writes).toEqual([
      { tenant_id: "tenant-a", claude_byo_enabled: false },
    ]);
  });

  it("keeps the switch as it was when the save is refused", async () => {
    const user = userEvent.setup();
    state.writeError = new Error("denied");
    render(withTestQuery(<OrgClaudeSwitch tenantId="tenant-a" />));
    await waitFor(() => expect(theSwitch()).toBeEnabled());

    await user.click(theSwitch());

    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("השמירה נכשלה: denied"),
    );
    expect(theSwitch()).not.toBeChecked();
  });
});
