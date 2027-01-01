import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { AddClientForm } from "./AddClientForm";

const mocks = vi.hoisted(() => ({
  similar: [] as Array<{ id: string; name: string; agency_name: string }>,
  hidden: false,
  checkFails: false,
  created: 0,
  existsBody: null as null | { p_known: Array<string>; p_phone?: string },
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
  useAgency: () => ({ selectedAgency: "all", setSelectedAgency: vi.fn() }),
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient<Database>("https://test.supabase.co", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: async (input, init) => await answer(new Request(input, init)),
      },
    }),
  };
});

/** One agency, the similar clients of the test, and the new client's id. */
async function answer(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  switch (pathname) {
    case "/rest/v1/agencies":
      return Response.json([{ id: "agency-1", name: "Agency" }]);
    case "/rest/v1/agency_tenant_access":
      return Response.json([]);
    case "/rest/v1/rpc/find_similar_clients":
      return mocks.checkFails
        ? Response.json({ message: "down" }, { status: 500 })
        : Response.json(mocks.similar);
    case "/rest/v1/rpc/similar_client_exists":
      mocks.existsBody = await request.json();
      return Response.json(mocks.hidden);
    case "/rest/v1/rpc/create_client_with_assignment":
      mocks.created += 1;
      return Response.json("client-1");
    default:
      throw new Error(`Unexpected request: ${pathname}`);
  }
}

/** Fills in the form and sends it. */
async function submit() {
  const user = userEvent.setup();
  const { wrapper } = createTestQueryHarness();
  render(<AddClientForm />, { wrapper });
  await user.click(screen.getByRole("button", { name: "הוסף לקוח" }));
  await screen.findByText("Agency");
  await user.type(screen.getByLabelText("שם הלקוח"), "New client");
  await user.type(screen.getByLabelText("טלפון"), "0501234567");
  await user.click(screen.getByRole("button", { name: "הוסף לקוח" }));
  return user;
}

describe("AddClientForm with a client that already exists", () => {
  beforeEach(() => {
    mocks.similar = [];
    mocks.hidden = false;
    mocks.checkFails = false;
    mocks.created = 0;
    mocks.existsBody = null;
  });

  it("opens a new client without a question", async () => {
    await submit();
    await waitFor(() => expect(mocks.created).toBe(1));
    expect(screen.queryByText("נראה שהלקוח כבר קיים")).toBeNull();
  });

  it("names the existing client and goes back to the filled form", async () => {
    mocks.similar = [
      { id: "client-9", name: "Existing", agency_name: "Agency MC" },
    ];
    const user = await submit();

    expect(await screen.findByText("Existing (Agency MC)")).toBeInTheDocument();
    expect(mocks.existsBody).toMatchObject({
      p_known: ["client-9"],
      p_phone: "0501234567",
    });
    await user.click(screen.getByRole("button", { name: "חזרה לטופס" }));

    expect(screen.getByLabelText("שם הלקוח")).toHaveValue("New client");
    expect(mocks.created).toBe(0);
  });

  it("says only that one exists when the user may not read it", async () => {
    mocks.hidden = true;
    const user = await submit();

    expect(
      await screen.findByText(/לקוח דומה שאין לך הרשאה לראות/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("listitem")).toBeNull();
    await user.click(screen.getByRole("button", { name: "לפתוח בכל זאת" }));

    await waitFor(() => expect(mocks.created).toBe(1));
  });

  it("says so when the check fails, and lets the user decide", async () => {
    mocks.checkFails = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = await submit();

    await screen.findByText("לא הצלחנו לבדוק אם הלקוח כבר קיים");
    expect(mocks.created).toBe(0);
    await user.click(screen.getByRole("button", { name: "לפתוח בכל זאת" }));

    await waitFor(() => expect(mocks.created).toBe(1));
  });
});
