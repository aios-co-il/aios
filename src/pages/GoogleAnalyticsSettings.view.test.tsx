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
import { supabase } from "@/integrations/supabase/client";
import {
  resetRecordedBackend,
  type RecordedBackend,
} from "@/components/integration-settings/recordedSupabase.test-fixture";
import GoogleAnalyticsSettings from "./GoogleAnalyticsSettings";

const backend = vi.hoisted((): RecordedBackend => ({
  requests: [],
  respond: () => undefined,
}));
const seen = vi.hoisted(() => ({
  toasts: [] as Array<string>,
  copies: [] as Array<string>,
  dialog: {} as Record<string, unknown>,
  integrations: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/contexts/TenantContext", () => ({
  useTenant: () => ({ currentTenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "user-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));
vi.mock("@/hooks/useUserIntegrations", () => ({
  useUserIntegrations: (tenantId: string, type: string) => ({
    data:
      tenantId === "tenant-1" && type === "google_analytics"
        ? seen.integrations
        : [],
    isLoading: false,
  }),
}));
vi.mock("@/lib/copyToClipboard", () => ({
  copyToClipboard: async (text: string, message: string) => {
    seen.copies.push(`${text}|${message}`);
    return true;
  },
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

const own = {
  id: "ga-own",
  user_id: "user-1",
  _isOwn: true,
  settings: { google_email: "me@example.test", needs_reauth: true },
};
const shared = {
  id: "ga-shared",
  user_id: "user-2",
  _isOwn: false,
  _sharedByName: "Noa",
  settings: { google_email: "noa@example.test" },
};

beforeEach(() => {
  resetRecordedBackend(backend);
  seen.toasts = [];
  seen.copies = [];
  seen.dialog = {};
  seen.integrations = [own, shared];
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
    data: { session: { access_token: "jwt-1" } },
    error: null,
  } as never);
});

/** Render the real page. */
function renderPage() {
  render(
    withTestQuery(
      <MemoryRouter>
        <GoogleAnalyticsSettings />
      </MemoryRouter>,
    ),
  );
}

/** Requests other than the reads every render starts with (the Make status). */
function actions() {
  return backend.requests.filter(
    (r) => r.method !== "GET" && r.path !== "/rest/v1/rpc/make_settings_status",
  );
}

/** The account row that shows this email. */
function accountRow(email: string) {
  return screen.getByText(email).closest(".border") as HTMLElement;
}

describe("GoogleAnalyticsSettings direct tab", () => {
  it("lists own and shared accounts with their actions", () => {
    renderPage();
    expect(screen.getByText("2 חשבונות מחוברים")).toBeInTheDocument();
    expect(
      within(accountRow("me@example.test"))
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["חבר מחדש", "שתף", "נתק"]);
    expect(accountRow("me@example.test").textContent).toContain(
      "נדרש חיבור מחדש",
    );
    expect(
      within(accountRow("noa@example.test"))
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["שיתופים"]);
    expect(accountRow("noa@example.test").textContent).toContain(
      'שותף ע"י Noa',
    );
    fireEvent.click(within(accountRow("noa@example.test")).getByRole("button"));
    expect(seen.dialog).toMatchObject({
      open: true,
      integrationId: "ga-shared",
      integrationName: "Google Analytics - noa@example.test",
      integrationOwnerId: "user-2",
    });
  });

  it("reconnects an own account with its email as the login hint", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "חבר מחדש" }));
    await waitFor(() => expect(actions()).toHaveLength(1));
    expect(actions()[0]).toEqual({
      method: "POST",
      path: "/functions/v1/google-analytics-auth?action=authorize",
      body: {
        tenantId: "tenant-1",
        userId: "user-1",
        addNew: false,
        origin: window.location.origin,
        loginHint: "me@example.test",
      },
    });
  });

  it("adds another account, and reports a failed connect", async () => {
    backend.respond = () => ({ status: 500, body: { error: "down" } });
    renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: /חבר חשבון Google נוסף/ }),
    );
    await waitFor(() =>
      expect(seen.toasts).toEqual(["error:שגיאה בהתחברות ל-Google Analytics"]),
    );
    expect(actions()[0].body).toMatchObject({ addNew: true });
    expect(actions()[0].body).not.toHaveProperty("loginHint");
  });

  it("disconnects an own account", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "נתק" }));
    await waitFor(() =>
      expect(seen.toasts).toEqual(["success:החיבור ל-Google Analytics נותק"]),
    );
    expect(actions()).toEqual([
      {
        method: "PATCH",
        path: "/rest/v1/tenant_integrations?id=eq.ga-own",
        body: { is_active: false },
      },
    ]);
  });

  it("offers the first connection when there is none", () => {
    seen.integrations = [];
    renderPage();
    expect(screen.getByText("לא מחובר")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "התחבר עם Google" }),
    ).toBeInTheDocument();
  });
});

describe("GoogleAnalyticsSettings Make tab", () => {
  /** Answer make_settings_status with an active row with these settings (null: no row), then open the tab. */
  async function openMakeTab(
    settings: Record<string, unknown> | null,
    hasToken = true,
  ) {
    backend.respond = (request) =>
      request.path === "/rest/v1/rpc/make_settings_status"
        ? {
            body: settings
              ? { id: "make-1", is_active: true, has_token: hasToken, settings }
              : null,
          }
        : { body: [] };
    renderPage();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Make.com" }), {
      button: 0,
      ctrlKey: false,
    });
    await waitFor(() =>
      expect(screen.queryByText("חיבור דרך Make.com")).toBeInTheDocument(),
    );
  }

  it("asks to connect Make first", async () => {
    await openMakeTab(null);
    expect(
      await screen.findByText("עבור להגדרות Make.com"),
    ).toBeInTheDocument();
    expect(backend.requests[0]).toMatchObject({
      method: "POST",
      path: "/rest/v1/rpc/make_settings_status",
      body: { p_tenant_id: "tenant-1" },
    });
  });

  it("asks to connect Make when the row has no token", async () => {
    await openMakeTab({ team_id: "1" }, false);
    expect(
      await screen.findByText("עבור להגדרות Make.com"),
    ).toBeInTheDocument();
  });

  it("shows the webhook and the template state", async () => {
    await openMakeTab({ google_analytics_template_scenario_id: "9" });
    expect(await screen.findByText("Make.com מחובר")).toBeInTheDocument();
    expect(screen.getByText(/Template Scenario מוגדר/)).toBeInTheDocument();
    const url = screen.getByText(/webhook-google-analytics-sync$/);
    fireEvent.click(
      within(url.parentElement as HTMLElement).getByRole("button"),
    );
    await waitFor(() => expect(seen.copies).toHaveLength(1));
    expect(seen.copies[0]).toMatch(
      /\/functions\/v1\/webhook-google-analytics-sync\|URL הועתק ללוח$/,
    );
  });

  it("asks for a template when none is set", async () => {
    await openMakeTab({});
    expect(await screen.findByText("הגדר Template")).toBeInTheDocument();
  });
});
