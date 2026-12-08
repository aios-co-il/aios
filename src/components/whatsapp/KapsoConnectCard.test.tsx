import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { withTestQuery } from "@/test/withTestQuery";
import { KapsoConnectCard } from "./KapsoConnectCard";

const backend = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t/acme/${path}` }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: backend.invoke } },
}));

/** The current address, so a test sees the return parameters removed. */
function CurrentSearch() {
  return <output aria-label="search">{useLocation().search}</output>;
}

/** The card on the WhatsApp settings page, opened at `entry`. */
function renderAt(entry: string) {
  render(
    withTestQuery(
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route
            path="/t/acme/whatsapp"
            element={
              <>
                <KapsoConnectCard tenantId="tenant-1" />
                <CurrentSearch />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    ),
  );
}

beforeEach(() => {
  backend.invoke.mockReset();
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});

describe("KapsoConnectCard", () => {
  it("asks for a setup link that returns to the WhatsApp settings page", async () => {
    const user = userEvent.setup();
    backend.invoke.mockResolvedValue({
      data: null,
      error: new FunctionsHttpError(
        new Response(JSON.stringify({ error: "kapso_not_configured" }), {
          status: 503,
        }),
      ),
    });
    renderAt("/t/acme/whatsapp");

    await user.click(screen.getByRole("button", { name: "חיבור דרך Kapso" }));

    await waitFor(() =>
      expect(backend.invoke).toHaveBeenCalledWith("kapso-whatsapp-connect", {
        body: {
          action: "start",
          tenant_id: "tenant-1",
          return_path: "/t/acme/meta-whatsapp-settings",
        },
      }),
    );
    expect(toast.error).toHaveBeenCalledWith(
      "החיבור דרך Kapso עדיין לא הוגדר בסביבה הזו.",
    );
  });

  it("saves the connected number once when Kapso sends the user back", async () => {
    backend.invoke.mockResolvedValue({
      data: {
        success: true,
        connections: [
          {
            integration_id: "line-1",
            phone_number_id: "555",
            display_phone_number: "+972 50-000-0000",
            verified_name: "Acme",
          },
        ],
      },
      error: null,
    });
    // Kapso may append its parameters with a second "?".
    renderAt(
      "/t/acme/whatsapp?kapso_tenant=tenant-1&kapso=connected?phone_number_id=555&status=completed",
    );

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("המספר חובר: Acme"),
    );
    expect(backend.invoke).toHaveBeenCalledTimes(1);
    expect(backend.invoke).toHaveBeenCalledWith("kapso-whatsapp-connect", {
      body: {
        action: "complete",
        tenant_id: "tenant-1",
        phone_number_id: "555",
      },
    });
    expect(screen.getByLabelText("search")).toHaveTextContent("");
  });

  it("waits while the page shows another organization than the one that started", async () => {
    renderAt("/t/acme/whatsapp?kapso_tenant=tenant-2&kapso=connected");

    await waitFor(() =>
      expect(screen.getByLabelText("search")).toHaveTextContent(
        "kapso_tenant=tenant-2",
      ),
    );
    expect(backend.invoke).not.toHaveBeenCalled();
  });
});
