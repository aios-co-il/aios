import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OutboundApprovalCard } from "./OutboundApprovalCard";

const state = vi.hoisted(() => ({
  role: { isOwner: true, isAgencyOwner: false, isSuperAdmin: false },
  row: null as {
    outbound_requires_approval: boolean;
    own_claude_requires_approval: boolean;
    follow_ups_require_approval: boolean;
  } | null,
  readFilters: [] as Array<[string, string]>,
  writes: [] as Array<unknown>,
  writeError: null as Error | null,
  toastError: vi.fn(),
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-a" }),
}));
vi.mock("@/hooks/useUserRole", () => ({ useUserRole: () => state.role }));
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
      upsert: async (row: Record<string, unknown>) => {
        state.writes.push(row);
        if (!state.writeError) {
          state.row = { ...ROW, ...state.row, ...row };
        }
        return { error: state.writeError };
      },
    }),
  },
}));

/** The database defaults of a new row. */
const ROW = {
  outbound_requires_approval: true,
  own_claude_requires_approval: true,
  follow_ups_require_approval: false,
};

function theSwitch(name = "לשלוח רק באישור") {
  return screen.getByRole("switch", { name });
}

const FOLLOW_UPS = "פולואפים אוטומטיים רק באישור";
const OWN_CLAUDE = "הודעות מ-Claude אישי רק באישור";

beforeEach(() => {
  state.role = { isOwner: true, isAgencyOwner: false, isSuperAdmin: false };
  state.row = { ...ROW, outbound_requires_approval: false };
  state.readFilters = [];
  state.writes = [];
  state.writeError = null;
  state.toastError.mockClear();
});

describe("OutboundApprovalCard", () => {
  it("lets an owner turn the switch on for their own org", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OutboundApprovalCard />));
    await waitFor(() => expect(theSwitch()).toBeEnabled());
    expect(theSwitch()).not.toBeChecked();

    await user.click(theSwitch());

    await waitFor(() => expect(theSwitch()).toBeChecked());
    expect(state.readFilters[0]).toEqual(["tenant_id", "tenant-a"]);
    expect(state.writes).toEqual([
      { tenant_id: "tenant-a", outbound_requires_approval: true },
    ]);
  });

  it("shows an org with no row as on", async () => {
    state.row = null;
    render(withTestQuery(<OutboundApprovalCard />));
    await waitFor(() => expect(theSwitch()).toBeChecked());
    expect(theSwitch(OWN_CLAUDE)).toBeChecked();
    expect(theSwitch(FOLLOW_UPS)).not.toBeChecked();
  });

  it("saves the own-Claude switch without touching the other", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OutboundApprovalCard />));
    await waitFor(() => expect(theSwitch(OWN_CLAUDE)).toBeEnabled());
    expect(theSwitch(OWN_CLAUDE)).toBeChecked();

    await user.click(theSwitch(OWN_CLAUDE));

    await waitFor(() => expect(theSwitch(OWN_CLAUDE)).not.toBeChecked());
    expect(theSwitch()).not.toBeChecked();
    expect(state.writes).toEqual([
      { tenant_id: "tenant-a", own_claude_requires_approval: false },
    ]);
  });

  it("shows a member the switch without letting them change it", async () => {
    state.role = { isOwner: false, isAgencyOwner: false, isSuperAdmin: false };
    state.row = ROW;
    render(withTestQuery(<OutboundApprovalCard />));
    await waitFor(() => expect(theSwitch()).toBeChecked());
    expect(theSwitch()).toBeDisabled();
    expect(theSwitch(OWN_CLAUDE)).toBeDisabled();
    expect(screen.getAllByText(/רק בעלי הארגון יכולים לשנות/)).toHaveLength(3);
  });

  it("keeps the switch as it was when the save is refused", async () => {
    const user = userEvent.setup();
    state.writeError = new Error("denied");
    render(withTestQuery(<OutboundApprovalCard />));
    await waitFor(() => expect(theSwitch()).toBeEnabled());
    await user.click(theSwitch());
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("השמירה נכשלה: denied"),
    );
    expect(theSwitch()).not.toBeChecked();
  });
});
