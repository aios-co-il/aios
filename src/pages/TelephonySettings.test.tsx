import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import {
  resetRecordedBackend,
  type RecordedBackend,
  type RecordedRequest,
} from "@/components/integration-settings/recordedSupabase.test-fixture";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";
import TelephonySettings from "./TelephonySettings";

const backend = vi.hoisted((): RecordedBackend => ({
  requests: [],
  respond: () => undefined,
}));
const toasts = vi.hoisted(() => [] as Array<string>);
const navigations = vi.hoisted(() => [] as Array<string>);

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "user-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t/${path}` }),
}));
vi.mock("react-router-dom", () => ({
  useNavigate: () => (path: string) => navigations.push(path),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (text: string) => toasts.push(`success:${text}`),
    error: (text: string, options?: { description?: string }) =>
      toasts.push(`error:${text}:${options?.description ?? ""}`),
  },
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createRecordedSupabase } =
    await import("@/components/integration-settings/recordedSupabase.test-fixture");
  return { supabase: createRecordedSupabase(backend) };
});

const settingsRow = {
  personal_phone: "0501112222",
  virtual_number: "031234567",
  auto_record: false,
};
const paycallRow = { id: "int-1", settings: { api_key: "key-123" } };

beforeEach(() => {
  resetRecordedBackend(backend);
  toasts.length = 0;
  navigations.length = 0;
});

/** Render with these rows; writes answer with writeStatus. */
function renderPage(settings: unknown, paycall: unknown, writeStatus = 201) {
  backend.respond = (request) => {
    if (request.method !== "GET") {
      return writeStatus === 201
        ? { status: 201, body: [] }
        : { status: writeStatus, body: { message: "boom" } };
    }
    if (request.path.includes("telephony_settings")) {
      return { body: settings ? [settings] : [] };
    }
    return { body: paycall ? [paycall] : [] };
  };
  render(withTestQuery(<TelephonySettings />));
}

/** Each request as method, path and body. */
function describeRequests(requests: Array<RecordedRequest>) {
  return requests.map((r) => [r.method, r.path, r.body]);
}

describe("TelephonySettings", () => {
  it("loads the saved settings and the Paycall key", async () => {
    renderPage(settingsRow, paycallRow);
    expect(await screen.findByDisplayValue("0501112222")).toBeTruthy();
    expect(screen.getByDisplayValue("031234567")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByDisplayValue("key-123")).toBeTruthy(),
    );
    expect(screen.getByText("✓ מחובר")).toBeTruthy();
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(describeRequests(backend.requests).sort()).toEqual([
      [
        "GET",
        "/rest/v1/telephony_settings?select=*&tenant_id=eq.tenant-1&user_id=eq.user-1",
        undefined,
      ],
      [
        "GET",
        `/rest/v1/tenant_integrations?select=${TENANT_INTEGRATION_PUBLIC_COLUMNS}&tenant_id=eq.tenant-1&integration_type=eq.paycall&is_active=eq.true`,
        undefined,
      ],
    ]);
  });

  it("saves settings and the API key", async () => {
    renderPage(settingsRow, paycallRow);
    await waitFor(() =>
      expect(screen.getByDisplayValue("key-123")).toBeTruthy(),
    );
    fireEvent.change(screen.getByDisplayValue("0501112222"), {
      target: { value: "0509998888" },
    });
    fireEvent.click(screen.getByRole("switch"));
    const before = backend.requests.length;
    fireEvent.click(screen.getByRole("button", { name: "שמור הגדרות" }));
    await waitFor(() =>
      expect(toasts).toEqual(["success:הגדרות טלפוניה נשמרו בהצלחה"]),
    );
    const writes = backend.requests
      .slice(before)
      .filter((r) => r.method !== "GET");
    expect(describeRequests(writes)).toEqual([
      [
        "POST",
        "/rest/v1/telephony_settings?on_conflict=tenant_id,user_id",
        {
          tenant_id: "tenant-1",
          user_id: "user-1",
          personal_phone: "0509998888",
          virtual_number: "031234567",
          auto_record: true,
          provider: "paycall",
        },
      ],
      [
        "POST",
        "/rest/v1/tenant_integrations?on_conflict=tenant_id,integration_type",
        {
          tenant_id: "tenant-1",
          integration_type: "paycall",
          is_active: true,
          settings: { api_key: "key-123" },
        },
      ],
    ]);
    await waitFor(() =>
      expect(
        backend.requests.slice(before).filter((r) => r.method === "GET"),
      ).toHaveLength(2),
    );
  });

  it("skips the key and nulls empty numbers when nothing is set", async () => {
    renderPage(null, null);
    expect(await screen.findByText("לא מוגדר")).toBeTruthy();
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "שמור הגדרות" }));
    await waitFor(() => expect(toasts).toHaveLength(1));
    const writes = backend.requests.filter((r) => r.method !== "GET");
    expect(describeRequests(writes)).toEqual([
      [
        "POST",
        "/rest/v1/telephony_settings?on_conflict=tenant_id,user_id",
        {
          tenant_id: "tenant-1",
          user_id: "user-1",
          personal_phone: null,
          virtual_number: null,
          auto_record: true,
          provider: "paycall",
        },
      ],
    ]);
  });

  it("shows the error when saving fails", async () => {
    renderPage(null, null, 400);
    fireEvent.click(await screen.findByRole("button", { name: "שמור הגדרות" }));
    await waitFor(() =>
      expect(toasts).toEqual(["error:שגיאה בשמירת הגדרות:boom"]),
    );
    expect(backend.requests.filter((r) => r.method !== "GET")).toHaveLength(1);
  });

  it("goes back to integrations", async () => {
    renderPage(null, null);
    fireEvent.click(
      await screen.findByRole("button", { name: "חזרה לאינטגרציות" }),
    );
    expect(navigations).toEqual(["/t/integrations"]);
  });
});
