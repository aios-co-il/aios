import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgClaudeCard } from "./OrgClaudeCard";

const state = vi.hoisted(() => ({
  calls: [] as Array<[string, Record<string, unknown>]>,
  lineFilters: [] as Array<[string, unknown]>,
  connections: [] as Array<Record<string, unknown>>,
  everyone: [
    { user_id: "me", phone: "972501234567", known_phone: null },
    { user_id: "owner", phone: null, known_phone: "972502222222" },
    { user_id: "listed", phone: null, known_phone: null },
    { user_id: "guest", phone: "972503333333", known_phone: null },
  ].map((m) => ({
    ...m,
    full_name: `שם ${m.user_id}`,
    email: null,
    known_source: m.known_phone && "staff",
    is_owner: m.user_id === "owner",
    is_admin: ["me", "owner"].includes(m.user_id),
  })),
  notAdmins: [
    { user_id: "listed", phone: "972501111111" },
    { user_id: "guest", phone: null },
    // On the list from before they became an admin.
    { user_id: "owner", phone: "972504444444" },
  ],
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "me" }),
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
      if (name === "tenant_claude_connections") {
        return { data: state.connections, error: null };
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

/** The owner's phone is a suggestion, so a save that allows it approves it first. */
const APPROVES_OWNER = [
  "tenant_member_phone_save",
  { p_tenant_id: "tenant-a", p_user_id: "owner", p_phone: "972502222222" },
];

/** Fills the routine and wake word, and saves. */
async function fillAndSave(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    await screen.findByLabelText("כתובת ה-API של המשימה"),
    FIRE_URL,
  );
  await user.type(screen.getByLabelText("טוקן"), "token-1");
  await user.clear(screen.getByLabelText("מילת הפעלה"));
  await user.type(screen.getByLabelText("מילת הפעלה"), "כרמן");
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
  state.connections = [];
});

describe("OrgClaudeCard", () => {
  it("saves the routine and the route for the chosen line", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
    await user.click(await screen.findByLabelText("קו וואטסאפ"));
    await user.click(await screen.findByRole("option", { name: "סליקה" }));
    await fillAndSave(user);

    await waitFor(() => expect(state.calls).toHaveLength(2));
    expect(state.calls).toEqual([
      APPROVES_OWNER,
      [
        "tenant_claude_connection_save",
        {
          p_tenant_id: "tenant-a",
          p_fire_url: FIRE_URL,
          p_fire_token: "token-1",
          p_wake_word: "כרמן",
          p_allowed_phones: ["972502222222"],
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

    await waitFor(() => expect(state.calls).toHaveLength(2));
    expect(state.calls[1][0]).toBe("tenant_claude_connection_save");
    expect(state.calls[1][1].p_integration_id).toBeUndefined();
  });

  it("does not save, and says why, when nobody is allowed", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
    await user.click(await screen.findByLabelText("גישה של שם owner"));
    await fillAndSave(user);

    expect(screen.getByRole("button", { name: "שמירה" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("אדם אחד מורשה");
    expect(state.calls).toEqual([]);
  });

  it("allows only the org's owner until others are switched on, also whoever's Claude it is", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
    expect(await screen.findByLabelText("גישה של שם owner")).toBeChecked();
    expect(screen.getByLabelText("גישה של שם me")).not.toBeChecked();
    expect(screen.getByLabelText("גישה של שם guest")).not.toBeChecked();
    await user.click(screen.getByLabelText("גישה של שם me"));
    await fillAndSave(user);

    await waitFor(() => expect(state.calls).toHaveLength(2));
    // A phone nobody approved yet is approved first, then the connection is saved with both.
    expect(state.calls[0]).toEqual(APPROVES_OWNER);
    expect(state.calls[1][1].p_allowed_phones).toEqual([
      "972501234567",
      "972502222222",
    ]);
  });

  it.each([
    [["972501234567", "972509999999"], true],
    [[], true],
    [["972501234567", "972509999999"], false],
  ])(
    "keeps who is allowed when a connection is saved again: %j, active %s",
    async (allowed, active) => {
      state.connections = [
        {
          link_id: "link-1",
          user_id: "me",
          integration_id: null,
          wake_word: "כרמן",
          allowed_phones: allowed,
          active,
        },
      ];
      const user = userEvent.setup();
      render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));
      await screen.findByText(/כבר יש חיבור שמור על שמך/);
      if (!active) {
        await screen.findByText(allowed.join(", "));
      }
      await fillAndSave(user);

      await waitFor(() => expect(state.calls).toHaveLength(1));
      // The database keeps what is saved, also a phone closed since the screen loaded.
      expect(state.calls[0][1].p_allowed_phones).toBeUndefined();
    },
  );

  it("offers no other owner unless a super admin may choose one", async () => {
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" />));

    await screen.findByLabelText("כתובת ה-API של המשימה");
    expect(screen.queryByLabelText("על שם מי החיבור")).toBeNull();
  });

  it("saves for the org admin a super admin chose, with that admin's phone", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<OrgClaudeCard tenantId="tenant-a" canChooseOwner />));
    await chooseOwner(user, "שם owner");
    await fillAndSave(user);

    await waitFor(() => expect(state.calls).toHaveLength(2));
    expect(state.calls[1][1]).toMatchObject({
      p_for_user_id: "owner",
      p_allowed_phones: ["972502222222"],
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
    await fillAndSave(user);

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
