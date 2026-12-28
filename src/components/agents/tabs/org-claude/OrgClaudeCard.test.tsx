import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgClaudeCard } from "./OrgClaudeCard";

const state = vi.hoisted(() => ({
  calls: [] as Array<[string, Record<string, unknown>]>,
  lineFilters: [] as Array<[string, unknown]>,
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
  await user.type(screen.getByLabelText("טלפונים מורשים (אחד בשורה)"), phone);
  await user.click(screen.getByRole("button", { name: "שמירה" }));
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
});
