import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { withTestQuery } from "@/test/withTestQuery";
import { WhatsappUnsubscribeSetting } from "./WhatsappUnsubscribeSetting";

const environment = vi.hoisted(() => ({
  isOwner: true,
  synced: true,
  fetch: vi.fn<typeof fetch>(),
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({
    tenantId: "tenant-1",
    isActiveTenantDbSynced: environment.synced,
  }),
}));
vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isOwner: environment.isOwner }),
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient<Database>("https://example.com", "test-key", {
      global: { fetch: (...args) => environment.fetch(...args) },
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  };
});

let saved: Array<unknown>;

beforeEach(() => {
  saved = [];
  environment.isOwner = true;
  environment.synced = true;
  environment.fetch.mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    if (request.method === "POST") {
      saved.push(await request.json());
      return new Response(null, { status: 201 });
    }
    expect(request.url).toContain("tenant_id=eq.tenant-1");
    return Response.json([]);
  });
});

afterEach(cleanup);

describe("WhatsappUnsubscribeSetting", () => {
  it("is off until the owner turns it on, and saves for the tenant", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<WhatsappUnsubscribeSetting />));
    const toggle = screen.getByRole("switch");
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).not.toBeChecked();

    await user.click(toggle);

    await waitFor(() => expect(toggle).toBeChecked());
    expect(saved).toEqual([
      {
        tenant_id: "tenant-1",
        setting_key: "broadcast_whatsapp_unsubscribe",
        setting_value: { mode: "reply" },
      },
    ]);
  });

  it("reads nothing until the database follows the organization", () => {
    environment.synced = false;
    render(withTestQuery(<WhatsappUnsubscribeSetting />));
    expect(environment.fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("switch")).toBeDisabled();
  });

  it("stays locked for anyone but the owner", async () => {
    environment.isOwner = false;
    render(withTestQuery(<WhatsappUnsubscribeSetting />));
    await waitFor(() => expect(environment.fetch).toHaveBeenCalled());
    expect(screen.getByRole("switch")).toBeDisabled();
  });
});
