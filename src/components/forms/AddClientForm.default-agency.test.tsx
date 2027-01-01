import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { AddClientForm } from "./AddClientForm";

const mocks = vi.hoisted(() => ({
  defaultAgency: [] as Array<{ id: string }>,
  rpcBodies: [] as Array<{ p_agency_id: string }>,
  selectedAgency: "all",
  setSelectedAgency: vi.fn(),
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useCustomFieldLabels", () => ({
  useCustomFieldLabels: () => ({
    getFieldLabel: (_field: string, label: string) => label,
  }),
}));
vi.mock("@/contexts/AgencyContext", () => ({
  useAgency: () => ({
    selectedAgency: mocks.selectedAgency,
    setSelectedAgency: mocks.setSelectedAgency,
  }),
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient<Database>("https://test.supabase.co", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: async (input, init) => {
          const request = new Request(input, init);
          const response = await answer(request);
          return new Response(JSON.stringify(response), {
            headers: { "Content-Type": "application/json" },
          });
        },
      },
    }),
  };
});

/** The two agencies, the organization's default, and the new client's id. */
async function answer(request: Request): Promise<unknown> {
  const url = new URL(request.url);
  switch (url.pathname) {
    case "/rest/v1/agencies":
      return url.searchParams.has("is_default")
        ? mocks.defaultAgency
        : [
            { id: "agency-mc", name: "Agency MC" },
            { id: "agency-ltd", name: "Agency LTD" },
          ];
    case "/rest/v1/agency_tenant_access":
      return [];
    case "/rest/v1/rpc/find_similar_clients":
      return [];
    case "/rest/v1/rpc/similar_client_exists":
      return false;
    case "/rest/v1/rpc/create_client_with_assignment":
      mocks.rpcBodies.push(await request.json());
      return "client-1";
    default:
      throw new Error(`Unexpected request: ${url.pathname}`);
  }
}

/** Opens the dialog; returns the user and the query client behind it. */
async function openForm() {
  const user = userEvent.setup();
  const { queryClient, wrapper } = createTestQueryHarness();
  render(<AddClientForm />, { wrapper });
  await user.click(screen.getByRole("button", { name: "הוסף לקוח" }));
  return { user, queryClient };
}

/** Types a name, sends the form and waits for the nth client to be created. */
async function create(user: ReturnType<typeof userEvent.setup>, nth = 1) {
  await user.type(screen.getByLabelText("שם הלקוח"), "New client");
  await user.click(screen.getByRole("button", { name: "הוסף לקוח" }));
  await waitFor(() => expect(mocks.rpcBodies).toHaveLength(nth));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("AddClientForm agency", () => {
  beforeEach(() => {
    mocks.defaultAgency = [{ id: "agency-ltd" }];
    mocks.rpcBodies = [];
    mocks.selectedAgency = "all";
    vi.clearAllMocks();
  });

  it("opens each new client under the organization's default agency", async () => {
    const { user } = await openForm();
    await screen.findByRole("combobox", { name: "סוכנות" });
    await screen.findByText("Agency LTD");
    await create(user);

    await user.click(screen.getByRole("button", { name: "הוסף לקוח" }));
    await screen.findByText("Agency LTD");
    await create(user, 2);

    expect(mocks.rpcBodies.map((body) => body.p_agency_id)).toEqual([
      "agency-ltd",
      "agency-ltd",
    ]);
  });

  it("keeps the agency the user picks instead", async () => {
    const { user } = await openForm();
    await user.click(await screen.findByText("Agency LTD"));
    await user.click(await screen.findByRole("option", { name: "Agency MC" }));
    await create(user);
    expect(mocks.rpcBodies[0].p_agency_id).toBe("agency-mc");
  });

  it("asks for an agency when the organization has no default", async () => {
    mocks.defaultAgency = [];
    const { user } = await openForm();
    expect(await screen.findByText("בחר סוכנות")).toBeInTheDocument();
    await user.type(screen.getByLabelText("שם הלקוח"), "New client");
    await user.click(screen.getByRole("button", { name: "הוסף לקוח" }));
    expect(await screen.findByText("סוכנות היא שדה חובה")).toBeInTheDocument();
    expect(mocks.rpcBodies).toHaveLength(0);
  });

  it("reloads the campaigner's own client list, so the new client shows", async () => {
    const { user, queryClient } = await openForm();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await screen.findByText("Agency LTD");
    await create(user);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["campaigner-client-ids"],
    });
  });

  it.each([
    { filter: "agency-mc", cleared: true },
    { filter: "agency-ltd", cleared: false },
    { filter: "all", cleared: false },
  ])("with the header filter on $filter", async ({ filter, cleared }) => {
    mocks.selectedAgency = filter;
    const { user } = await openForm();
    await screen.findByText("Agency LTD");
    await create(user);
    expect(mocks.setSelectedAgency.mock.calls).toEqual(
      cleared ? [["all"]] : [],
    );
  });
});
