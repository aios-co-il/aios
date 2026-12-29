import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgClaudeAccess } from "./OrgClaudeAccess";
import { useClaudeConnections } from "./useClaudeAccess";

const state = vi.hoisted(() => ({
  writes: [] as Array<[string, Record<string, unknown>]>,
  allowed: [] as Array<string>,
  refusal: null as Error | null,
  active: true,
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: async () => ({ data: [], error: null }),
      };
      return chain;
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "tenant_claude_connections") {
        const connection = {
          link_id: "link-1",
          user_id: "felix",
          integration_id: null,
          wake_word: "קלוד",
          allowed_phones: state.allowed,
          active: state.active,
        };
        return { data: [connection], error: null };
      }
      if (name === "tenant_member_phone_list") {
        const members = [
          ["felix", "פליקס", null, "972501111111", true],
          ["dani", "דני", "972502222222", null, false],
          ["raya", "רעיה", null, null, false],
        ].map(([user_id, full_name, phone, known_phone, is_owner]) => ({
          user_id,
          full_name,
          email: null,
          phone,
          known_phone,
          known_source: known_phone && "staff",
          is_owner,
        }));
        return { data: members, error: null };
      }
      state.writes.push([name, args]);
      return { data: null, error: state.refusal };
    },
  },
}));

const CHANGE = { p_tenant_id: "tenant-a", p_link_id: "link-1" };

/** Says when the list has loaded, for a test that expects nothing in it. */
function SettledQueries() {
  const loaded = useClaudeConnections("tenant-a").isSuccess;
  return loaded ? <p>settled</p> : null;
}

/** Shows the list and presses the member's switch. */
async function press(name: string) {
  const user = userEvent.setup();
  render(withTestQuery(<OrgClaudeAccess tenantId="tenant-a" />));
  await user.click(await screen.findByLabelText(`גישה של ${name}`));
}

beforeEach(() => {
  state.writes = [];
  state.allowed = [];
  state.refusal = null;
  state.active = true;
  vi.clearAllMocks();
});

describe("OrgClaudeAccess", () => {
  it("warns that nobody is allowed, and opens the owner's known phone after approving it", async () => {
    await press("פליקס");

    expect(screen.getByRole("alert")).toHaveTextContent("אף אחד לא מורשה");
    await waitFor(() =>
      expect(state.writes).toEqual([
        [
          "tenant_member_phone_save",
          {
            p_tenant_id: "tenant-a",
            p_user_id: "felix",
            p_phone: "972501111111",
          },
        ],
        [
          "tenant_claude_phone_set",
          { ...CHANGE, p_phone: "972501111111", p_allowed: true },
        ],
      ]),
    );
  });

  it("shows no switches for a connection that was switched off", async () => {
    state.active = false;
    render(
      withTestQuery(
        <>
          <OrgClaudeAccess tenantId="tenant-a" />
          <SettledQueries />
        </>,
      ),
    );
    await screen.findByText("settled");
    expect(screen.queryByText(/מי מגיע ל-Claude/)).toBeNull();
  });

  it("blocks a member and changes nothing else", async () => {
    // The same phone as the member's, as an earlier version saved it.
    state.allowed = ["0502222222"];
    await press("דני");

    await waitFor(() =>
      expect(state.writes).toEqual([
        [
          "tenant_claude_phone_set",
          { ...CHANGE, p_phone: "972502222222", p_allowed: false },
        ],
      ]),
    );
  });

  it("keeps the switch of a blocked member off, unless the Claude is theirs", async () => {
    render(withTestQuery(<OrgClaudeAccess tenantId="tenant-a" />));

    expect(await screen.findByLabelText("גישה של דני")).toBeDisabled();
    expect(screen.getByLabelText("גישה של פליקס")).toBeEnabled();
  });

  it("shows an allowed phone that is no member's, so it can be blocked", async () => {
    state.allowed = ["972509999999"];
    await press("972509999999");

    await waitFor(() =>
      expect(state.writes[0][1]).toMatchObject({ p_allowed: false }),
    );
  });

  it("asks for a phone where AIOS holds none", async () => {
    render(withTestQuery(<OrgClaudeAccess tenantId="tenant-a" />));

    expect(await screen.findByLabelText("מספר חדש של רעיה")).toBeVisible();
    expect(screen.queryByLabelText("גישה של רעיה")).toBeNull();
  });

  it("does not open the phone when approving it was refused", async () => {
    state.refusal = new Error("taken");
    await press("פליקס");

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("השמירה נכשלה: taken"),
    );
    expect(state.writes.map(([name]) => name)).toEqual([
      "tenant_member_phone_save",
    ]);
  });
});
