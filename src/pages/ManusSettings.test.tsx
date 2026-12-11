import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import {
  resetRecordedBackend,
  type RecordedBackend,
} from "@/components/integration-settings/recordedSupabase.test-fixture";
import ManusSettings from "./ManusSettings";

const backend = vi.hoisted((): RecordedBackend => ({
  requests: [],
  respond: () => undefined,
}));
const toasts = vi.hoisted(() => [] as Array<string>);

vi.mock("@/contexts/TenantContext", () => ({
  useTenant: () => ({ currentTenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (text: string) => toasts.push(`success:${text}`),
    error: (text: string) => toasts.push(`error:${text}`),
  },
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createRecordedSupabase } =
    await import("@/components/integration-settings/recordedSupabase.test-fixture");
  return { supabase: createRecordedSupabase(backend) };
});

const row = {
  id: "row-1",
  is_active: true,
  settings: { api_key: "old", region: "x" },
};

beforeEach(() => {
  resetRecordedBackend(backend);
  toasts.length = 0;
});

/** Render with this integration row (or none). */
function renderPage(integration: unknown, functionReply: unknown = {}) {
  backend.respond = (request) =>
    request.path.startsWith("/rest/v1/")
      ? { body: request.method === "GET" && integration ? [integration] : [] }
      : { body: functionReply };
  render(
    withTestQuery(
      <MemoryRouter>
        <ManusSettings />
      </MemoryRouter>,
    ),
  );
}

/** Non-read requests the page sent. */
function writes() {
  return backend.requests
    .filter((r) => r.method !== "GET")
    .map((r) => [r.method, r.path, r.body]);
}

describe("ManusSettings", () => {
  it("inserts the key when not connected", async () => {
    renderPage(null);
    expect(await screen.findByText("לא מחובר")).toBeInTheDocument();
    fireEvent.change(
      screen.getByPlaceholderText("הכנס את מפתח ה-API של Manus"),
      {
        target: { value: " key-1 " },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "חבר את Manus" }));
    await waitFor(() =>
      expect(toasts).toEqual(["success:מפתח API של Manus נשמר בהצלחה"]),
    );
    expect(writes()).toEqual([
      [
        "POST",
        "/rest/v1/tenant_integrations",
        {
          tenant_id: "tenant-1",
          integration_type: "manus",
          settings: { api_key: "key-1" },
          is_active: true,
        },
      ],
    ]);
  });

  it("updates the key over the existing settings", async () => {
    renderPage(row);
    expect(await screen.findByText(/Webhook לא רשום/)).toBeInTheDocument();
    fireEvent.change(
      screen.getByPlaceholderText("הכנס את מפתח ה-API של Manus"),
      {
        target: { value: "key-2" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "עדכן מפתח" }));
    await waitFor(() => expect(toasts).toHaveLength(1));
    expect(writes()).toEqual([
      [
        "PATCH",
        "/rest/v1/tenant_integrations?id=eq.row-1",
        { settings: { api_key: "key-2", region: "x" }, is_active: true },
      ],
    ]);
  });

  it("tests the connection, registers the webhook and disconnects", async () => {
    renderPage(row);
    fireEvent.click(await screen.findByRole("button", { name: "בדוק חיבור" }));
    await waitFor(() =>
      expect(toasts).toEqual(["success:החיבור ל-Manus תקין!"]),
    );
    fireEvent.click(screen.getByRole("button", { name: "רשום Webhook" }));
    await waitFor(() => expect(toasts).toHaveLength(2));
    fireEvent.click(screen.getByRole("button", { name: "נתק" }));
    await waitFor(() => expect(toasts).toHaveLength(3));
    expect(toasts.slice(1)).toEqual([
      "success:Webhook נרשם בהצלחה!",
      "success:Manus נותק בהצלחה",
    ]);
    expect(writes()).toEqual([
      [
        "POST",
        "/functions/v1/manus-api",
        { action: "test_connection", tenantId: "tenant-1" },
      ],
      [
        "POST",
        "/functions/v1/manus-api",
        { action: "register_webhook", tenantId: "tenant-1" },
      ],
      [
        "PATCH",
        "/rest/v1/tenant_integrations?id=eq.row-1",
        { is_active: false },
      ],
    ]);
  });

  it("shows a registered webhook and a failed test", async () => {
    renderPage(
      { ...row, settings: { webhook_id: "wh-9" } },
      { error: "bad key" },
    );
    expect(
      await screen.findByText("Webhook רשום (ID: wh-9)"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "רשום Webhook" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "בדוק חיבור" }));
    await waitFor(() => expect(toasts).toEqual(["error:שגיאת חיבור: bad key"]));
  });
});
