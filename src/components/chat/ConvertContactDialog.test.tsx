import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { withTestQuery } from "@/test/withTestQuery";
import { ConvertContactDialog } from "./ConvertContactDialog";

const mocks = vi.hoisted(() => ({
  rpcBody: "",
  defaultAgency: [] as Array<{ id: string }>,
  similar: [] as Array<{ id: string; name: string }>,
  provider: null as null | { integration_type: string },
  updatedRows: [] as Array<{ id: string }>,
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useTerminology", () => ({
  useTerminology: () => ({ terms: {} }),
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient<Database>("https://test.supabase.co", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: async (input, init) => {
          const request = new Request(input, init);
          const path = new URL(request.url).pathname;
          let response;
          if (path === "/rest/v1/agencies") {
            response = new URL(request.url).searchParams.has("is_default")
              ? mocks.defaultAgency
              : [{ id: "agency-1", name: "Test agency" }];
          } else if (path === "/rest/v1/tenant_integrations") {
            response = mocks.provider;
          } else if (
            path === "/rest/v1/clients" &&
            request.method === "PATCH"
          ) {
            response = mocks.updatedRows;
          } else if (path === "/rest/v1/rpc/find_similar_clients") {
            response = mocks.similar;
          } else if (path === "/rest/v1/rpc/similar_client_exists") {
            response = false;
          } else if (path === "/rest/v1/rpc/create_client_with_assignment") {
            mocks.rpcBody = await request.text();
            response = "client-1";
          } else if (path === "/functions/v1/convert-unknown-contact") {
            response = { success: true };
          } else {
            throw new Error(`Unexpected request: ${request.method} ${path}`);
          }
          return new Response(JSON.stringify(response), {
            headers: { "Content-Type": "application/json" },
          });
        },
      },
    }),
  };
});

describe("ConvertContactDialog client RPC arguments", () => {
  beforeEach(() => {
    mocks.rpcBody = "";
    mocks.provider = null;
    mocks.updatedRows = [];
    vi.clearAllMocks();
  });

  it.each([
    { label: "blank", phone: "", email: "", notes: "", optionalArgs: {} },
    {
      label: "populated",
      phone: "0501234567",
      email: "contact@example.test",
      notes: "Keep this note",
      optionalArgs: {
        p_phone: "0501234567",
        p_email: "contact@example.test",
        p_notes: "Keep this note",
      },
    },
  ])("serializes $label optional fields through the SDK", async (values) => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(
      withTestQuery(
        <ConvertContactDialog
          open
          type="client"
          senderName="New client"
          senderPhone={values.phone}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />,
      ),
    );
    await user.click(screen.getByRole("combobox"));
    await user.click(
      await screen.findByRole("option", { name: "Test agency" }),
    );
    fireEvent.change(screen.getByLabelText("אימייל"), {
      target: { value: values.email },
    });
    fireEvent.change(screen.getByLabelText("הערות"), {
      target: { value: values.notes },
    });
    await user.click(screen.getByRole("button", { name: "המר" }));
    await waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith("client-1", "client"),
    );
    expect(JSON.parse(mocks.rpcBody)).toEqual({
      p_tenant_id: "tenant-1",
      p_agency_id: "agency-1",
      p_name: "New client",
      ...values.optionalArgs,
    });
  });
});

describe("ConvertContactDialog chat provider on a new client", () => {
  beforeEach(() => {
    mocks.provider = { integration_type: "manus_wa" };
    vi.clearAllMocks();
  });

  async function convert() {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(
      withTestQuery(
        <ConvertContactDialog
          open
          type="client"
          senderName="New client"
          senderPhone=""
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />,
      ),
    );
    await user.click(screen.getByRole("combobox"));
    await user.click(
      await screen.findByRole("option", { name: "Test agency" }),
    );
    await user.click(screen.getByRole("button", { name: "המר" }));
    await waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith("client-1", "client"),
    );
  }

  it("warns when no row was updated", async () => {
    mocks.updatedRows = [];
    await convert();
    expect(mocks.toast.warning).toHaveBeenCalledTimes(1);
  });

  it("reports success when the provider row was updated", async () => {
    mocks.updatedRows = [{ id: "client-1" }];
    await convert();
    expect(mocks.toast.success).toHaveBeenCalledTimes(1);
    expect(mocks.toast.warning).not.toHaveBeenCalled();
  });
});

describe("ConvertContactDialog agency of a new client", () => {
  beforeEach(() => {
    mocks.rpcBody = "";
    mocks.provider = null;
    vi.clearAllMocks();
  });

  it("starts on the organization's default agency", async () => {
    mocks.defaultAgency = [{ id: "agency-1" }];
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(
      withTestQuery(
        <ConvertContactDialog
          open
          type="client"
          senderName="New client"
          senderPhone=""
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />,
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox")).toHaveTextContent("Test agency"),
    );
    await user.click(screen.getByRole("button", { name: "המר" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(JSON.parse(mocks.rpcBody).p_agency_id).toBe("agency-1");
    mocks.defaultAgency = [];
  });
});

describe("ConvertContactDialog with a client that already exists", () => {
  it("opens it only after the warning is confirmed", async () => {
    mocks.rpcBody = "";
    mocks.provider = null;
    mocks.defaultAgency = [{ id: "agency-1" }];
    mocks.similar = [{ id: "client-9", name: "Existing client" }];
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(
      withTestQuery(
        <ConvertContactDialog
          open
          type="client"
          senderName="New client"
          senderPhone=""
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />,
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox")).toHaveTextContent("Test agency"),
    );
    await user.click(screen.getByRole("button", { name: "המר" }));
    expect(await screen.findByText("Existing client")).toBeInTheDocument();
    expect(mocks.rpcBody).toBe("");

    await user.click(screen.getByRole("button", { name: "לפתוח בכל זאת" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    mocks.defaultAgency = [];
    mocks.similar = [];
  });
});
