import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import {
  resetRecordedBackend,
  type RecordedBackend,
  type RecordedRequest,
} from "@/components/integration-settings/recordedSupabase.test-fixture";
import UnifiedSettings from "./UnifiedSettings";

const backend = vi.hoisted((): RecordedBackend => ({
  requests: [],
  respond: () => undefined,
}));
const seen = vi.hoisted(() => ({
  toasts: [] as Array<Record<string, unknown>>,
  picker: {} as Record<string, unknown>,
}));

vi.mock("@/contexts/TenantContext", () => ({
  useTenant: () => ({ currentTenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({
    toast: (value: Record<string, unknown>) => seen.toasts.push(value),
  }),
}));
vi.mock("@/components/unified/UnifiedProviderPicker", () => ({
  default: (props: Record<string, unknown>) => {
    seen.picker = props;
    return null;
  },
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createRecordedSupabase } =
    await import("@/components/integration-settings/recordedSupabase.test-fixture");
  return { supabase: createRecordedSupabase(backend) };
});

/** Answer list, workspace list and delete like unified-connections does. */
function respond(request: RecordedRequest) {
  const action = (request.body as { action?: string })?.action;
  if (action === "list") {
    return {
      body: {
        connections: [
          {
            id: "c1",
            integration_type: "unified",
            settings: { integration_name: "hubspot", unified_category: "crm" },
          },
          { id: "c2", integration_type: "unified_raw" },
        ],
      },
    };
  }
  if (action === "list_workspace_integrations") {
    return {
      body: {
        integrations: [
          {
            name: "HubSpot",
            type: "hubspot",
            icon_url: "https://x.test/h.png",
            categories: ["crm", "marketing"],
          },
          { name: "Zoho", type: "zoho", icon_url: null, categories: [] },
        ],
      },
    };
  }
  return { body: {} };
}

beforeEach(() => {
  resetRecordedBackend(backend);
  backend.respond = respond;
  seen.toasts = [];
  seen.picker = {};
});

/** Render the real page. */
function renderPage() {
  render(
    withTestQuery(
      <MemoryRouter>
        <UnifiedSettings />
      </MemoryRouter>,
    ),
  );
}

describe("UnifiedSettings", () => {
  it("lists active connections and deletes one", async () => {
    renderPage();
    expect(await screen.findByText("hubspot")).toBeInTheDocument();
    expect(screen.getByText("unified_raw")).toBeInTheDocument();
    expect(screen.getByAltText("hubspot")).toHaveAttribute(
      "src",
      "https://x.test/h.png",
    );
    expect(
      backend.requests
        .map((r) => r.body as { action: string })
        .sort((a, b) => a.action.localeCompare(b.action)),
    ).toEqual([
      { action: "list", tenant_id: "tenant-1" },
      { action: "list_workspace_integrations", tenant_id: "tenant-1" },
    ]);
    fireEvent.click(
      screen
        .getAllByRole("button")
        .filter((b) => b.querySelector(".text-destructive"))[0],
    );
    await waitFor(() =>
      expect(seen.toasts).toEqual([{ title: "החיבור נותק בהצלחה" }]),
    );
    expect(
      backend.requests.find(
        (r) => (r.body as { action: string }).action === "delete",
      )?.body,
    ).toEqual({
      action: "delete",
      tenant_id: "tenant-1",
      connection_id: "c1",
    });
  });

  it("opens the picker for an available integration", async () => {
    renderPage();
    await screen.findByText("hubspot");
    fireEvent.mouseDown(
      screen.getByRole("tab", { name: /אינטגרציות זמינות/ }),
      {
        button: 0,
        ctrlKey: false,
      },
    );
    const zoho = await screen.findByText("Zoho");
    expect(screen.getByText("HubSpot").closest(".flex-1")?.textContent).toBe(
      "HubSpotמחוברcrm, marketing",
    );
    fireEvent.click(zoho);
    expect(seen.picker).toMatchObject({
      open: true,
      selectedCategory: { key: "zoho", label: "Zoho" },
      tenantId: "tenant-1",
      directIntegrationType: "zoho",
    });
  });

  it("reports a failed delete", async () => {
    renderPage();
    await screen.findByText("hubspot");
    backend.respond = () => ({ status: 500, body: { error: "x" } });
    fireEvent.click(
      screen
        .getAllByRole("button")
        .filter((b) => b.querySelector(".text-destructive"))[0],
    );
    await waitFor(() => expect(seen.toasts).toHaveLength(1));
    expect(seen.toasts[0]).toMatchObject({
      title: "שגיאה בניתוק",
      variant: "destructive",
    });
  });
});
