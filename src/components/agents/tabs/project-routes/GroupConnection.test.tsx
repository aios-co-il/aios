import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { GroupConnection } from "./GroupConnection";

const db = vi.hoisted(() => ({
  rpc: vi.fn(),
  tables: {} as Record<string, unknown>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: db.rpc,
    from: (table: string) => {
      /** What the chain resolves to. */
      function result() {
        return Promise.resolve({ data: db.tables[table], error: null });
      }
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: result,
        maybeSingle: result,
        then: (resolve: (value: unknown) => unknown) => result().then(resolve),
      };
      return chain;
    },
  },
}));

describe("GroupConnection", () => {
  beforeEach(() => {
    db.rpc.mockReset().mockResolvedValue({ error: null });
    db.tables = {
      claude_group_connections: null,
      claude_group_chats: [],
      whatsapp_groups: [
        { group_chat_id: "1@g.us", group_name: "קבוצה ראשונה" },
        { group_chat_id: "2@g.us", group_name: "קבוצה שנייה" },
      ],
    };
  });

  it("saves the routine and clears the token, with no groups before it", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<GroupConnection tenantId="tenant" />));

    await user.type(
      await screen.findByLabelText("כתובת ההפעלה של המשימה"),
      "https://api.anthropic.com/x",
    );
    const token = screen.getByLabelText("הטוקן של המשימה");
    await user.type(token, "secret");
    expect(screen.queryByPlaceholderText("חיפוש קבוצה לפי שם")).toBeNull();
    await user.click(screen.getByRole("button", { name: "חיבור" }));

    expect(db.rpc).toHaveBeenCalledWith("claude_group_connection_save", {
      p_tenant_id: "tenant",
      p_fire_url: "https://api.anthropic.com/x",
      p_fire_token: "secret",
    });
    await waitFor(() => expect(token).toHaveValue(""));
  });

  it("shows the connected groups and adds one by search", async () => {
    db.tables.claude_group_connections = { active: true };
    db.tables.claude_group_chats = [
      { group_chat_id: "1@g.us", work_route_id: null },
    ];
    const user = userEvent.setup();
    render(withTestQuery(<GroupConnection tenantId="tenant" />));

    expect(await screen.findByLabelText("קבוצה ראשונה")).toBeChecked();
    expect(screen.queryByLabelText("קבוצה שנייה")).toBeNull();
    await user.type(screen.getByPlaceholderText("חיפוש קבוצה לפי שם"), "שנייה");
    await user.click(screen.getByLabelText("קבוצה שנייה"));

    expect(db.rpc).toHaveBeenCalledWith("claude_group_chat_set", {
      p_tenant_id: "tenant",
      p_group_chat_id: "2@g.us",
      p_connected: true,
    });
  });

  it("returns only a group that came from a project", async () => {
    db.tables.claude_group_connections = { active: true };
    db.tables.claude_group_chats = [
      { group_chat_id: "1@g.us", work_route_id: "route" },
      { group_chat_id: "2@g.us", work_route_id: null },
    ];
    const user = userEvent.setup();
    render(withTestQuery(<GroupConnection tenantId="tenant" />));

    expect(await screen.findByLabelText("קבוצה שנייה")).toBeChecked();
    await user.click(screen.getByRole("button", { name: "החזרה לפרויקט" }));

    expect(db.rpc).toHaveBeenCalledWith("claude_group_chat_return", {
      p_tenant_id: "tenant",
      p_group_chat_id: "1@g.us",
    });
  });
});
