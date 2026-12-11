import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CarmenConversationAccessTab } from "./CarmenConversationAccessTab";

type Write = { table: string; op: string; payload: unknown };

const writes: Array<Write> = [];

const rows: Record<string, unknown> = {
  carmen_access_policies: {
    id: "p1",
    updated_at: "2026-12-01T00:00:00Z",
    private_phones: [
      {
        phone: "972501112222",
        surfaces: ["whatsapp_private"],
        source: "policy",
      },
    ],
    allowed_group_ids: ["g1"],
    require_direct_address: true,
    open_member_groups: false,
    deny_message_he: "לא מזהה",
  },
  clients: [
    { id: "c1", name: "לקוח א", whatsapp_group_id: "g1", agency_id: "a1" },
  ],
  agencies: [{ id: "a1", name: "סוכנות א" }],
  carmen_client_group_access: [
    {
      id: "l1",
      client_id: "c1",
      agency_id: "a1",
      whatsapp_group_id: "g1",
      allow_client_contacts: false,
      allow_assigned_campaigners: true,
      answer_client_reports: true,
      info_boundary: "external_only",
    },
  ],
  carmen_whatsapp_identities: [],
};

/** A PostgREST-like chain: reads resolve to the table's rows, writes are recorded. */
function chain(table: string) {
  const result = () => {
    const data = rows[table];
    return { data, error: null };
  };
  const q = {
    select: () => q,
    eq: () => q,
    order: () => q,
    maybeSingle: () =>
      Promise.resolve(
        table === "carmen_whatsapp_identities"
          ? { data: null, error: null }
          : result(),
      ),
    upsert: (payload: unknown) => {
      writes.push({ table, op: "upsert", payload });
      return Promise.resolve({ data: null, error: null });
    },
    update: (payload: unknown) => {
      writes.push({ table, op: "update", payload });
      return { eq: () => Promise.resolve({ data: null, error: null }) };
    },
    then: (resolve: (value: unknown) => unknown) => resolve(result()),
  };
  return q;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    functions: { invoke: vi.fn() },
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));
vi.mock("@/lib/carmenManusGroups", () => ({
  fetchCarmenManusGroups: () =>
    Promise.resolve([
      { id: "g1", group_name: "קבוצה אחת" },
      { id: "g2", group_name: "קבוצה שתיים" },
    ]),
  fetchManusGroupsSyncInfo: () =>
    Promise.resolve({ hasSync: true, count: 2, syncedAt: undefined }),
  syncCarmenManusGroups: vi.fn(),
}));
vi.mock("@/lib/carmenAccessAutomation", () => ({
  fetchCarmenAutomationConfig: () => Promise.resolve(null),
  buildPolicyFromAutomation: vi.fn(),
}));

describe("CarmenConversationAccessTab", () => {
  beforeEach(() => {
    writes.length = 0;
  });

  it("shows the stored policy and saves it with the client links", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CarmenConversationAccessTab agent={{ id: "agent-1", name: "כרמן" }} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("972501112222")).toBeTruthy();
    expect(screen.getByText("קבוצה שתיים")).toBeTruthy();
    expect(screen.getByText("1 / 2 מסומנות להגיבה")).toBeTruthy();
    expect(screen.getByDisplayValue("לא מזהה")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: /שמור הרשאות/ }));

    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[0]).toMatchObject({
      table: "carmen_access_policies",
      op: "upsert",
      payload: {
        tenant_id: "t1",
        agent_id: "agent-1",
        private_phones: [
          {
            phone: "972501112222",
            surfaces: ["whatsapp_private"],
            source: "policy",
          },
        ],
        allowed_group_ids: ["g1"],
        require_direct_address: true,
        open_member_groups: false,
        deny_message_he: "לא מזהה",
      },
    });
    expect(writes[1]).toMatchObject({
      table: "carmen_client_group_access",
      op: "update",
      payload: {
        tenant_id: "t1",
        client_id: "c1",
        agency_id: "a1",
        whatsapp_group_id: "g1",
        allow_client_contacts: false,
        allow_assigned_campaigners: true,
        answer_client_reports: true,
        info_boundary: "external_only",
      },
    });
  });
});
