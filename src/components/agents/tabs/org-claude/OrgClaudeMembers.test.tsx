import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { MyClaudeCard } from "./MyClaudeCard";
import { OrgClaudeMembers } from "./OrgClaudeMembers";

const state = vi.hoisted(() => ({
  calls: [] as Array<[string, Record<string, unknown>]>,
  memberFilters: [] as Array<[string, unknown]>,
  myPhone: null as string | null,
  phoneError: null as Error | null,
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-a" }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: (column: string, value: unknown) => {
          if (table === "tenant_claude_members") {
            state.memberFilters.push([column, value]);
          }
          return chain;
        },
        maybeSingle: async () => ({
          data:
            table === "tenant_claude_members"
              ? state.myPhone && { phone: state.myPhone }
              : { claude_byo_enabled: true },
          error: table === "tenant_claude_members" ? state.phoneError : null,
        }),
        order: async () => ({ data: [], error: null }),
      };
      return chain;
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "tenant_claude_my_connections") {
        return { data: [], error: null };
      }
      state.calls.push([name, args]);
      const members = [
        {
          user_id: "dani",
          full_name: "דני",
          email: null,
          phone: "972501234567",
          connected: true,
        },
        {
          user_id: "raya",
          full_name: "ראיה",
          email: null,
          phone: null,
          connected: false,
        },
      ];
      return {
        data: name === "tenant_claude_member_list" ? members : listOrId(name),
        error: null,
      };
    },
  },
}));

/** Another list (the phones card) is empty; a write returns an id. */
const listOrId = (name: string) => (name.endsWith("_list") ? [] : "id");

/** The calls that change something. */
function writes() {
  return state.calls.filter(([name]) => !name.endsWith("_list"));
}

beforeEach(() => {
  state.calls = [];
  state.memberFilters = [];
  state.myPhone = null;
  state.phoneError = null;
});

describe("OrgClaudeMembers", () => {
  it("lets a member connect from the phone the admin typed", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeMembers tenantId="tenant-a" />));

    await user.type(
      await screen.findByLabelText("הטלפון של ראיה"),
      "0507654321",
    );
    await user.click(
      screen.getByRole("button", { name: "שמירת ההרשאה של ראיה" }),
    );

    await waitFor(() =>
      expect(writes()).toEqual([
        [
          "tenant_claude_member_save",
          { p_tenant_id: "tenant-a", p_user_id: "raya", p_phone: "0507654321" },
        ],
      ]),
    );
  });

  it("takes the permission back only after a confirmation", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeMembers tenantId="tenant-a" />));
    const remove = await screen.findByRole("button", {
      name: "ביטול ההרשאה של דני",
    });

    await user.click(remove);
    expect(writes()).toEqual([]);

    confirm.mockReturnValueOnce(true);
    await user.click(remove);
    await waitFor(() =>
      expect(writes()).toEqual([
        [
          "tenant_claude_member_remove",
          { p_tenant_id: "tenant-a", p_user_id: "dani" },
        ],
      ]),
    );
    confirm.mockRestore();
  });
});

describe("MyClaudeCard", () => {
  it("is hidden from a member no admin allowed", async () => {
    render(withTestQuery(<MyClaudeCard userId="raya" />));

    await waitFor(() =>
      expect(state.memberFilters).toEqual([
        ["tenant_id", "tenant-a"],
        ["user_id", "raya"],
      ]),
    );
    expect(screen.queryByText("ה-Claude שלי בוואטסאפ")).toBeNull();
  });

  it("offers another try when the permission could not be read", async () => {
    state.phoneError = new Error("offline");
    const user = userEvent.setup();
    render(withTestQuery(<MyClaudeCard userId="dani" />));
    const retry = await screen.findByRole("button", { name: "ניסיון נוסף" });

    state.phoneError = null;
    state.myPhone = "972501234567";
    await user.click(retry);
    expect(await screen.findByText("ה-Claude שלי בוואטסאפ")).toBeVisible();
  });

  it("connects the member from the phone the admin set, which they cannot edit", async () => {
    state.myPhone = "972501234567";
    const user = userEvent.setup();
    render(withTestQuery(<MyClaudeCard userId="dani" />));

    await user.type(
      await screen.findByLabelText("כתובת ה-API של המשימה"),
      "https://api.anthropic.com/v1/claude_code/routines/trig_1/fire",
    );
    await user.type(screen.getByLabelText("טוקן"), "token-1");
    expect(screen.queryByLabelText("טלפונים מורשים (אחד בשורה)")).toBeNull();
    await user.click(screen.getByRole("button", { name: "שמירה" }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toEqual([
      "tenant_claude_connection_save",
      {
        p_tenant_id: "tenant-a",
        p_fire_url:
          "https://api.anthropic.com/v1/claude_code/routines/trig_1/fire",
        p_fire_token: "token-1",
        p_wake_word: "קלוד",
        p_allowed_phones: ["972501234567"],
        p_integration_id: undefined,
      },
    ]);
  });
});
