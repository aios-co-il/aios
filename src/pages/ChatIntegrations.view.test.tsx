import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import {
  resetRecordedBackend,
  type RecordedBackend,
} from "@/components/integration-settings/recordedSupabase.test-fixture";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";
import ChatIntegrations from "./ChatIntegrations";
import {
  chatIntegrationsResponder,
  manyChatRow,
} from "./ChatIntegrations.view.test-fixture";

const backend = vi.hoisted((): RecordedBackend => ({
  requests: [],
  respond: () => undefined,
}));
const seen = vi.hoisted(() => ({
  toasts: [] as Array<string>,
  copies: [] as Array<string>,
  dialog: {} as Record<string, unknown>,
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "user-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));
vi.mock("@/lib/copyToClipboard", () => ({
  copyToClipboard: async (text: string, message: string) =>
    seen.copies.push(`${text}|${message}`),
}));
vi.mock("@/components/forms/ManageIntegrationPermissionsDialog", () => ({
  ManageIntegrationPermissionsDialog: (props: Record<string, unknown>) => {
    seen.dialog = props;
    return null;
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (text: string) => seen.toasts.push(`success:${text}`),
    error: (text: string) => seen.toasts.push(`error:${text}`),
  },
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createRecordedSupabase } =
    await import("@/components/integration-settings/recordedSupabase.test-fixture");
  return { supabase: createRecordedSupabase(backend) };
});

beforeEach(() => {
  resetRecordedBackend(backend);
  backend.respond = chatIntegrationsResponder;
  seen.toasts = [];
  seen.copies = [];
  seen.dialog = {};
  manyChatRow.is_active = true;
});

/** Render the real page. */
function renderPage() {
  render(
    withTestQuery(
      <MemoryRouter>
        <ChatIntegrations />
      </MemoryRouter>,
    ),
  );
}

/** The card whose title is the provider name. */
function card(name: string) {
  return screen.getByText(name).closest(".relative") as HTMLElement;
}

/** Writes the page sent, as method, path and body. */
function writes() {
  return backend.requests
    .filter((r) => r.method !== "GET")
    .map((r) => [r.method, r.path, r.body]);
}

describe("ChatIntegrations page", () => {
  it("renders each provider's status and actions", async () => {
    renderPage();
    await screen.findByText("Sales");
    await waitFor(() =>
      expect(within(card("ManyChat")).getByText("פעיל")).toBeInTheDocument(),
    );
    const texts = [
      "Meta WhatsApp הרשמי",
      "ManyChat",
      "Green API (אישי)",
      "Manus WhatsApp",
    ].map((name) =>
      within(card(name))
        .getAllByRole("button")
        .map((b) => b.textContent)
        .concat(
          within(card(name))
            .queryAllByRole("switch")
            .map((s) => s.getAttribute("aria-checked") ?? ""),
        ),
    );
    expect(texts).toEqual([
      ["ניהול הגדרות", "הרשאות", "true"],
      ["ניהול הגדרות", "הרשאות", "true"],
      ["ניהול הגדרות", "הרשאות", "false"],
      ["הגדר עכשיו"],
    ]);
    expect(screen.getByText("שותף על ידי: Owner One")).toBeInTheDocument();
    fireEvent.click(
      within(card("Green API (אישי)")).getByRole("button", { name: "הרשאות" }),
    );
    expect(seen.dialog).toMatchObject({
      open: true,
      integrationId: "ga-1",
      integrationName: "Green API (אישי)",
      integrationOwnerId: "user-1",
    });
  });

  it("turns ManyChat off by its id", async () => {
    renderPage();
    await screen.findByText("Sales");
    const toggle = within(card("ManyChat")).getByRole("switch");
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(seen.toasts).toEqual(["success:סטטוס חיבור עודכן"]),
    );
    expect(writes()).toEqual([
      [
        "PATCH",
        "/rest/v1/tenant_integrations?id=eq.mc-1",
        { is_active: false },
      ],
    ]);
  });

  it("turns ManyChat on by clearing the tenant's rows first", async () => {
    manyChatRow.is_active = false;
    renderPage();
    await screen.findByText("Sales");
    await waitFor(() =>
      expect(within(card("ManyChat")).getByRole("switch")).toHaveAttribute(
        "aria-checked",
        "false",
      ),
    );
    fireEvent.click(within(card("ManyChat")).getByRole("switch"));
    await waitFor(() =>
      expect(seen.toasts).toEqual(["success:סטטוס חיבור עודכן"]),
    );
    expect(writes()).toEqual([
      [
        "PATCH",
        "/rest/v1/tenant_integrations?tenant_id=eq.tenant-1&integration_type=eq.manychat",
        { is_active: false },
      ],
      ["PATCH", "/rest/v1/tenant_integrations?id=eq.mc-1", { is_active: true }],
    ]);
  });

  it("turns personal and Meta providers on or off by id", async () => {
    renderPage();
    await screen.findByText("Sales");
    await waitFor(() =>
      expect(
        within(card("Green API (אישי)")).getByRole("switch"),
      ).toBeEnabled(),
    );
    fireEvent.click(within(card("Green API (אישי)")).getByRole("switch"));
    await waitFor(() => expect(seen.toasts).toHaveLength(1));
    fireEvent.click(within(card("Meta WhatsApp הרשמי")).getByRole("switch"));
    await waitFor(() => expect(seen.toasts).toHaveLength(2));
    expect(writes()).toEqual([
      [
        "PATCH",
        "/rest/v1/tenant_integrations?id=eq.ga-1&user_id=eq.user-1",
        { is_active: true },
      ],
      [
        "PATCH",
        "/rest/v1/tenant_integrations?id=eq.meta-1",
        { is_active: false },
      ],
    ]);
  });

  it("blocks a group and copies its invite link", async () => {
    renderPage();
    const sales = await screen.findByText("Sales");
    const row = sales.closest("label") as HTMLElement;
    expect(row.textContent).toBe(
      "SalesפעילAgency Adealshttps://chat.whatsapp.com/abc",
    );
    expect(screen.getByText("Old").closest("label")?.textContent).toBe(
      "Oldחסוםאין קישור הזמנה שמור",
    );
    fireEvent.click(within(row).getByRole("button"));
    expect(seen.copies).toEqual([
      "https://chat.whatsapp.com/abc|קישור הקבוצה הועתק",
    ]);
    expect(writes()).toEqual([]);
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    await waitFor(() =>
      expect(seen.toasts).toContain("success:סטטוס קבוצה עודכן בהצלחה"),
    );
    // The DOM runner delivers this click to the checkbox twice; each write is the same.
    expect(new Set(writes().map((write) => JSON.stringify(write)))).toEqual(
      new Set([
        JSON.stringify([
          "PATCH",
          "/rest/v1/whatsapp_groups?id=eq.g1",
          { is_blocked: true },
        ]),
      ]),
    );
  });

  it("reads groups, permissions and shared owners", async () => {
    renderPage();
    await screen.findByText("שותף על ידי: Owner One");
    const paths = backend.requests
      .map((r) => r.path)
      .filter(
        (p) => !p.includes("integration_type=eq.") || p.includes("id=in."),
      );
    expect(paths.sort()).toEqual([
      "/rest/v1/integration_user_permissions?select=integration_id&user_id=eq.user-1",
      "/rest/v1/profiles?select=id,full_name,email&id=in.(owner-1)",
      `/rest/v1/tenant_integrations?select=${TENANT_INTEGRATION_PUBLIC_COLUMNS}&id=in.(shared-1)&integration_type=eq.green_api`,
      "/rest/v1/whatsapp_groups?select=*,agencies(name)&tenant_id=eq.tenant-1&order=group_name.asc",
    ]);
  });
});
