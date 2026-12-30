import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgClaudeCard } from "./OrgClaudeCard";

const state = vi.hoisted(() => ({
  saveError: null as Error | null,
  saved: false,
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "me" }),
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({
      data: { claude_byo_enabled: true },
      error: null,
    }),
    order: async () => ({ data: [], error: null }),
  };
  const me = {
    user_id: "me",
    phone: "972501234567",
    known_phone: null,
    known_source: null,
    full_name: "שם me",
    email: null,
    is_owner: true,
  };
  const connection = {
    link_id: "link-1",
    user_id: "me",
    integration_id: null,
    wake_word: "קלוד",
    allowed_phones: ["972501234567"],
    active: true,
  };
  return {
    supabase: {
      from: () => chain,
      rpc: async (name: string) => {
        if (name === "tenant_claude_connection_save") {
          state.saved = !state.saveError;
          return { data: "id", error: state.saveError };
        }
        if (name === "tenant_member_phone_list") {
          return { data: [me], error: null };
        }
        if (name === "tenant_claude_connections") {
          return { data: state.saved ? [connection] : [], error: null };
        }
        return { data: [], error: null };
      },
    },
  };
});

async function save(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    await screen.findByLabelText("כתובת ה-API של המשימה"),
    "https://api.anthropic.com/v1/claude_code/routines/trig_1/fire",
  );
  await user.type(screen.getByLabelText("טוקן"), "token-1");
  await user.click(screen.getByRole("button", { name: "שמירה" }));
}

beforeEach(() => {
  state.saveError = null;
  state.saved = false;
});

describe("OrgClaudeSavedNotice", () => {
  it("says what was saved while the fields are empty, without the replace warning", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
    await save(user);

    expect(await screen.findByText(/החיבור נשמר, עם מילת/)).toHaveTextContent(
      "קלוד",
    );
    expect(screen.getByLabelText("טוקן")).toHaveValue("");
    // The saved connection is loaded again, and is not taken for one about to be replaced.
    await screen.findByText(/מי מגיע ל-Claude של שם me/);
    expect(screen.queryByText(/כבר יש חיבור שמור/)).toBeNull();

    await user.type(screen.getByLabelText("טוקן"), "token-2");
    expect(screen.queryByText(/החיבור נשמר, עם מילת/)).toBeNull();
    expect(screen.getByText(/כבר יש חיבור שמור/)).toBeInTheDocument();

    await user.clear(screen.getByLabelText("טוקן"));
    await save(user);
    expect(await screen.findByText(/נשאר מורשה, כמו ברשימה/)).toBeVisible();
  });

  it("does not claim a save that failed, and keeps the fields", async () => {
    state.saveError = new Error("refused");
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
    await save(user);

    expect(screen.queryByText(/החיבור נשמר, עם מילת/)).toBeNull();
    expect(screen.getByLabelText("טוקן")).toHaveValue("token-1");
  });
});
