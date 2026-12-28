import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgClaudeCard } from "./OrgClaudeCard";

const state = vi.hoisted(() => ({
  calls: [] as Array<[string, Record<string, unknown>]>,
  lineFilters: [] as Array<[string, unknown]>,
  everyone: ["owner", "listed", "guest"].map((id) => ({
    user_id: id,
    full_name: `שם ${id}`,
    email: null,
    phone: null,
  })),
  notAdmins: [
    { user_id: "listed", phone: "972501111111" },
    { user_id: "guest", phone: null },
  ],
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: (column: string, value: unknown) => {
          if (table === "tenant_integrations") {
            state.lineFilters.push([column, value]);
          }
          return chain;
        },
        maybeSingle: async () => ({
          data: { claude_byo_enabled: true },
          error: null,
        }),
        order: async () => ({
          data: [
            { id: "line-052", display_name: "זומי" },
            { id: "line-076", display_name: "סליקה" },
          ],
          error: null,
        }),
      };
      return chain;
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "tenant_claude_my_connections") {
        return { data: [], error: null };
      }
      if (name === "tenant_member_phone_list") {
        return { data: state.everyone, error: null };
      }
      if (name === "tenant_claude_member_list") {
        return { data: state.notAdmins, error: null };
      }
      state.calls.push([name, args]);
      return { data: "id", error: null };
    },
  },
}));

const FIRE_URL =
  "https://api.anthropic.com/v1/claude_code/routines/trig_1/fire";

/** Fills the routine and wake word, and saves. */
async function fillAndSave(
  user: ReturnType<typeof userEvent.setup>,
  phone = "0501234567",
) {
  await user.type(
    await screen.findByLabelText("כתובת ה-API של המשימה"),
    FIRE_URL,
  );
  await user.type(screen.getByLabelText("טוקן"), "token-1");
  await user.clear(screen.getByLabelText("מילת הפעלה"));
  await user.type(screen.getByLabelText("מילת הפעלה"), "כרמן");
  if (phone) {
    await user.type(screen.getByLabelText("טלפונים מורשים (אחד בשורה)"), phone);
  }
  await user.click(screen.getByRole("button", { name: "שמירה" }));
}

/** Chooses whose connection is saved. */
async function chooseOwner(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.click(await screen.findByLabelText("על שם מי החיבור"));
  await user.click(await screen.findByRole("option", { name }));
}

beforeEach(() => {
  state.calls = [];
  state.lineFilters = [];
});

describe("OrgClaudeCard", () => {
  it("saves the routine and the route for the chosen line", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
    await user.click(await screen.findByLabelText("קו וואטסאפ"));
    await user.click(await screen.findByRole("option", { name: "סליקה" }));
    await fillAndSave(user);

    await waitFor(() => expect(state.calls).toHaveLength(1));
    expect(state.calls).toEqual([
      [
        "tenant_claude_connection_save",
        {
          p_tenant_id: "tenant-a",
          p_fire_url: FIRE_URL,
          p_fire_token: "token-1",
          p_wake_word: "כרמן",
          p_allowed_phones: ["0501234567"],
          p_integration_id: "line-076",
        },
      ],
    ]);
    expect(state.lineFilters[0]).toEqual(["tenant_id", "tenant-a"]);
  });

  it("answers on every line when none is chosen", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
    await fillAndSave(user);

    await waitFor(() => expect(state.calls).toHaveLength(1));
    expect(state.calls[0][1].p_integration_id).toBeUndefined();
  });

  it("does not save, and says why, when no phone may wake it", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
    await fillAndSave(user, "12");

    expect(screen.getByRole("button", { name: "שמירה" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("מספר טלפון אחד");
    expect(state.calls).toEqual([]);

    const phones = screen.getByLabelText("טלפונים מורשים (אחד בשורה)");
    await user.clear(phones);
    await user.type(phones, "0501234567");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "שמירה" })).toBeEnabled();
  });

  it("offers no other owner unless a super admin may choose one", async () => {
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));

    await screen.findByLabelText("כתובת ה-API של המשימה");
    expect(screen.queryByLabelText("על שם מי החיבור")).toBeNull();
  });

  it("saves for the org admin a super admin chose, with the phones typed", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" canChooseOwner />));
    await chooseOwner(user, "שם owner");
    await fillAndSave(user);

    await waitFor(() => expect(state.calls).toHaveLength(1));
    expect(state.calls[0][1]).toMatchObject({
      p_for_user_id: "owner",
      p_allowed_phones: ["0501234567"],
    });
    expect(toast.success).toHaveBeenCalledWith(
      expect.stringContaining("על שם שם owner"),
    );
  });

  it("saves for a member on the list with the phone the admin set", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" canChooseOwner />));
    await chooseOwner(user, "שם listed");
    expect(screen.getByText("972501111111")).toBeInTheDocument();
    await fillAndSave(user, "");

    await waitFor(() => expect(state.calls).toHaveLength(1));
    expect(state.calls[0][1]).toMatchObject({
      p_for_user_id: "listed",
      p_allowed_phones: ["972501111111"],
    });
  });

  it("leaves out a member who may not connect", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" canChooseOwner />));
    await user.click(await screen.findByLabelText("על שם מי החיבור"));

    await screen.findByRole("option", { name: "שם owner" });
    expect(screen.queryByRole("option", { name: "שם guest" })).toBeNull();
  });
});
