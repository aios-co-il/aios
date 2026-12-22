import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import {
  resetRecordedBackend,
  type RecordedBackend,
} from "@/components/integration-settings/recordedSupabase.test-fixture";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";
import TikTokSettings from "./TikTokSettings";

const backend = vi.hoisted((): RecordedBackend => ({
  requests: [],
  respond: () => undefined,
}));
const toasts = vi.hoisted(() => [] as Array<string>);

vi.mock("@/contexts/TenantContext", () => ({
  useTenant: () => ({ currentTenantId: "tenant-1" }),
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

const connected = {
  id: "row-1",
  is_active: true,
  settings: {
    display_name: "Brand",
    is_verified: true,
    open_id: "oid-1",
    follower_count: 12345,
    likes_count: 7,
    bio: "hello",
    profile_url: "https://tiktok.test/@brand",
  },
};

beforeEach(() => {
  resetRecordedBackend(backend);
  toasts.length = 0;
});

/** Render with this integration row and edge-function reply. */
function renderPage(integration: unknown, functionReply: unknown = {}) {
  backend.respond = (request) =>
    request.path.startsWith("/rest/v1/")
      ? { body: integration ? [integration] : [] }
      : { body: functionReply };
  render(withTestQuery(<TikTokSettings />));
}

/** The edge functions the page called. */
function functionCalls() {
  return backend.requests
    .filter((r) => r.path.startsWith("/functions/v1/"))
    .map((r) => `${r.method} ${r.path}`);
}

describe("TikTokSettings", () => {
  it("connects an account", async () => {
    renderPage(null);
    fireEvent.click(
      await screen.findByRole("button", { name: "חבר חשבון TikTok" }),
    );
    await waitFor(() =>
      expect(toasts).toEqual(["success:חשבון TikTok חובר בהצלחה"]),
    );
    expect(functionCalls()).toEqual(["POST /functions/v1/tiktok-connect"]);
    expect(backend.requests[0].path).toBe(
      `/rest/v1/tenant_integrations?select=${TENANT_INTEGRATION_PUBLIC_COLUMNS}&tenant_id=eq.tenant-1&integration_type=eq.tiktok`,
    );
  });

  it("reports a connector error", async () => {
    renderPage(null, { error: "no token" });
    fireEvent.click(
      await screen.findByRole("button", { name: "חבר חשבון TikTok" }),
    );
    await waitFor(() => expect(toasts).toEqual(["error:כשל בחיבור: no token"]));
  });

  it("shows the account, refreshes and disconnects", async () => {
    renderPage(connected);
    expect(await screen.findByText("מאומת")).toBeInTheDocument();
    expect(screen.getByText("oid-1")).toBeInTheDocument();
    expect(screen.getByText("עוקבים").nextSibling).toHaveTextContent(
      (12345).toLocaleString("he-IL"),
    );
    expect(screen.getByText("סרטונים").nextSibling).toHaveTextContent("0");
    expect(screen.getByText("hello")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "פתח פרופיל ב-TikTok" }),
    ).toHaveAttribute("href", "https://tiktok.test/@brand");
    fireEvent.click(screen.getByRole("button", { name: "רענן נתוני חשבון" }));
    await waitFor(() => expect(toasts).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "נתק חשבון" }));
    await waitFor(() => expect(toasts).toHaveLength(2));
    expect(toasts[1]).toBe("success:החשבון נותק");
    expect(functionCalls()).toEqual([
      "POST /functions/v1/tiktok-connect",
      "POST /functions/v1/tiktok-disconnect",
    ]);
  });
});
