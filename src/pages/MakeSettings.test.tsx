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
import MakeSettings from "./MakeSettings";
import { respond } from "./MakeSettings.test-fixture";

const backend = vi.hoisted((): RecordedBackend => ({
  requests: [],
  respond: () => undefined,
}));
const toasts = vi.hoisted(() => [] as Array<Record<string, unknown>>);

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));
vi.mock("@/hooks/use-toast", () => ({
  toast: (value: Record<string, unknown>) => toasts.push(value),
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createRecordedSupabase } =
    await import("@/components/integration-settings/recordedSupabase.test-fixture");
  return { supabase: createRecordedSupabase(backend) };
});

beforeEach(() => {
  resetRecordedBackend(backend);
  backend.respond = respond;
  toasts.length = 0;
});

/** Render the real page with a fresh query cache. */
function renderPage() {
  return render(
    withTestQuery(
      <MemoryRouter>
        <MakeSettings />
      </MemoryRouter>,
    ),
  );
}

/** Requests to make-api, by action. */
function makeApiCalls(action: string) {
  return backend.requests.filter(
    (request) =>
      request.path === "/functions/v1/make-api" &&
      (request.body as { action?: string }).action === action,
  );
}

/** Open a Radix tab the way a pointer does. */
function openTab(name: string) {
  const tab = screen.getByRole("tab", { name });
  fireEvent.mouseDown(tab, { button: 0, ctrlKey: false });
}

describe("MakeSettings", () => {
  it("loads the saved settings into the form without the token", async () => {
    renderPage();
    expect(await screen.findByDisplayValue("team-1")).toBeInTheDocument();
    const token = screen.getByLabelText("API Token") as HTMLInputElement;
    expect(token.value).toBe("");
    expect(token.placeholder).toBe("טוקן שמור (מוסתר). להחלפה, הזן טוקן חדש");
    expect(screen.getByText("מחובר")).toBeInTheDocument();
    expect(backend.requests[0]).toEqual({
      method: "POST",
      path: "/rest/v1/rpc/make_settings_status",
      body: { p_tenant_id: "tenant-1" },
    });
    expect(
      backend.requests.some((r) =>
        r.path.startsWith("/rest/v1/tenant_integrations?select=*"),
      ),
    ).toBe(false);
    await waitFor(() => expect(makeApiCalls("list_scenarios")).toHaveLength(1));
    expect(makeApiCalls("list_scenarios")[0].body).toEqual({
      action: "list_scenarios",
      tenant_id: "tenant-1",
      region: "us1",
    });
    expect(await screen.findByText("Ads template")).toBeInTheDocument();
  });

  it("tests the saved account through the tenant", async () => {
    renderPage();
    await screen.findByDisplayValue("team-1");
    fireEvent.click(screen.getByRole("button", { name: "בדוק חיבור" }));
    await waitFor(() => expect(toasts).toHaveLength(1));
    expect(makeApiCalls("test_connection")[0].body).toEqual({
      action: "test_connection",
      tenant_id: "tenant-1",
      region: "us1",
    });
    expect(toasts[0]).toEqual({
      title: "החיבור הצליח!",
      description: "מחובר כ: Dana",
    });
  });

  it("tests a newly typed token with the form values", async () => {
    renderPage();
    await screen.findByDisplayValue("team-1");
    fireEvent.change(screen.getByLabelText("API Token"), {
      target: { value: "token-2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "בדוק חיבור" }));
    await waitFor(() => expect(toasts).toHaveLength(1));
    expect(makeApiCalls("test_connection")[0].body).toEqual({
      action: "test_connection",
      api_token: "token-2",
      team_id: "team-1",
      region: "us1",
    });
  });

  it("saves over the existing row without resending the token", async () => {
    renderPage();
    await screen.findByDisplayValue("team-1");
    fireEvent.change(screen.getByLabelText("Team ID"), {
      target: { value: "team-2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "שמור הגדרות" }));
    await waitFor(() => expect(toasts).toHaveLength(1));
    const save = backend.requests.find(
      (r) => r.path === "/rest/v1/rpc/update_make_settings",
    );
    const body = save?.body as {
      p_integration_id: string;
      p_settings: Record<string, unknown>;
    };
    expect(body.p_integration_id).toBe("row-1");
    expect(body.p_settings).toMatchObject({
      api_token: "",
      team_id: "team-2",
      region: "us1",
      google_ads_template_scenario_id: "11",
    });
    expect(Object.keys(body.p_settings)).toEqual([
      "api_token",
      "team_id",
      "region",
      "google_ads_template_scenario_id",
      "connected_at",
    ]);
    expect(backend.requests.some((r) => r.method === "PATCH")).toBe(false);
    expect(toasts[0]).toEqual({
      title: "ההגדרות נשמרו",
      description: "החיבור ל-Make.com הוגדר בהצלחה",
    });
  });

  it("inserts a new row when none exists", async () => {
    backend.respond = (request) =>
      request.path === "/rest/v1/rpc/make_settings_status"
        ? { body: null }
        : respond(request);
    renderPage();
    const token = await screen.findByLabelText("API Token");
    fireEvent.change(token, { target: { value: "t" } });
    fireEvent.change(screen.getByLabelText("Team ID"), {
      target: { value: "9" },
    });
    fireEvent.click(screen.getByRole("button", { name: "שמור הגדרות" }));
    await waitFor(() => expect(toasts).toHaveLength(1));
    const writes = backend.requests.filter(
      (r) =>
        r.path.startsWith("/rest/v1/tenant_integrations") ||
        r.path.startsWith("/rest/v1/rpc/"),
    );
    expect(writes.map((r) => `${r.method} ${r.path}`)).toEqual([
      "POST /rest/v1/rpc/make_settings_status",
      "GET /rest/v1/tenant_integrations?select=id&tenant_id=eq.tenant-1&integration_type=eq.make_api&limit=1",
      'POST /rest/v1/tenant_integrations?columns="tenant_id","integration_type","settings","is_active"',
      "POST /rest/v1/rpc/make_settings_status",
    ]);
    expect(writes[2].body).toMatchObject([
      {
        tenant_id: "tenant-1",
        integration_type: "make_api",
        settings: { api_token: "t", team_id: "9", region: "eu1" },
        is_active: true,
      },
    ]);
  });

  it("disconnects by turning the row off", async () => {
    renderPage();
    await screen.findByDisplayValue("team-1");
    fireEvent.click(screen.getByRole("button", { name: "נתק" }));
    await waitFor(() => expect(toasts).toHaveLength(1));
    const patch = backend.requests.find((r) => r.method === "PATCH");
    expect(patch).toEqual({
      method: "PATCH",
      path: "/rest/v1/tenant_integrations?id=eq.row-1",
      body: { is_active: false },
    });
    expect(toasts[0]).toEqual({
      title: "החיבור נותק",
      description: "האינטגרציה עם Make.com נותקה",
    });
  });

  it("lists connections on their tab", async () => {
    renderPage();
    await screen.findByDisplayValue("team-1");
    openTab("חיבורים");
    const google = await screen.findByText("Google");
    const rows = within(google.closest("tbody") as HTMLElement).getAllByRole(
      "row",
    );
    expect(rows.map((row) => row.textContent)).toEqual([
      "Googlegoogle-adsתקין",
      "Brokenhttpלא תקין",
      "Connection c3Unknownתקין",
    ]);
  });

  it("lists scenarios and runs one", async () => {
    renderPage();
    await screen.findByDisplayValue("team-1");
    openTab("Scenarios");
    const table = (await screen.findByText("copies ads")).closest(
      "tbody",
    ) as HTMLElement;
    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => row.textContent),
    ).toEqual([
      "Ads templatecopies adsפעילכל 15 דקותהפעל",
      "Paused oneמושההידניהפעל",
      "Off oneלא פעילידניהפעל",
    ]);
    fireEvent.click(within(table).getAllByRole("button", { name: "הפעל" })[1]);
    await waitFor(() => expect(toasts).toHaveLength(1));
    expect(makeApiCalls("run_scenario")[0].body).toEqual({
      action: "run_scenario",
      tenant_id: "tenant-1",
      region: "us1",
      scenario_id: 12,
    });
    expect(toasts[0]).toEqual({
      title: "ה-Scenario הופעל",
      description: "הפעולה נשלחה ל-Make.com בהצלחה",
    });
  });
});
