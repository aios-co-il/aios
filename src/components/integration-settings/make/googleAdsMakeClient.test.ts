import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  assertMakeConfigured,
  fetchMakeSettingsStatus,
  invokeMakeApiForTenant,
  listGoogleAdsMakeConnections,
} from "./googleAdsMakeClient";
import type { MakeSettingsStatus } from "./makeTypes";

const rpcMock = vi.fn();
const invokeMock = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: Array<unknown>) => rpcMock(...args),
    functions: {
      invoke: (...args: Array<unknown>) => invokeMock(...args),
    },
  },
}));

const TENANT_ID = "11111111-1111-4111-8111-111111111111";

const READY_STATUS: MakeSettingsStatus = {
  id: "int-1",
  is_active: true,
  has_token: true,
  settings: {
    team_id: "42",
    region: "eu2",
    google_ads_template_scenario_id: "tpl-99",
  },
};

describe("googleAdsMakeClient", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    invokeMock.mockReset();
  });

  it("reads token-free status via make_settings_status RPC", async () => {
    rpcMock.mockResolvedValue({ data: READY_STATUS, error: null });

    const status = await fetchMakeSettingsStatus(TENANT_ID);

    expect(rpcMock).toHaveBeenCalledWith("make_settings_status", {
      p_tenant_id: TENANT_ID,
    });
    expect(status).toEqual(READY_STATUS);
    expect(status?.settings).not.toHaveProperty("api_token");
  });

  it("returns null when make_settings_status returns null (unauthorized or missing)", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    const status = await fetchMakeSettingsStatus(TENANT_ID);

    expect(status).toBeNull();
  });

  it("lists Google Ads connections using tenant_id without api_token", async () => {
    const connections = [{ id: "c1", name: "Main Ads" }];
    invokeMock.mockResolvedValue({ data: { connections }, error: null });

    const result = await listGoogleAdsMakeConnections(TENANT_ID, READY_STATUS);

    expect(invokeMock).toHaveBeenCalledWith("make-api", {
      body: {
        action: "list_google_ads_connections",
        tenant_id: TENANT_ID,
        region: "eu2",
      },
    });
    const sentBody = invokeMock.mock.calls[0][1].body as Record<
      string,
      unknown
    >;
    expect(sentBody).not.toHaveProperty("api_token");
    expect(result).toEqual({ connections, error: null });
  });

  it("skips make-api when has_token is false", async () => {
    const missingToken: MakeSettingsStatus = {
      ...READY_STATUS,
      has_token: false,
    };

    const result = await listGoogleAdsMakeConnections(TENANT_ID, missingToken);

    expect(invokeMock).not.toHaveBeenCalled();
    expect(result).toEqual({ connections: [], error: null });
  });

  it("surfaces tenant authorization failures when listing connections", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: { message: "Forbidden: not a member of tenant (403)" },
    });

    const result = await listGoogleAdsMakeConnections(TENANT_ID, READY_STATUS);

    expect(result.connections).toEqual([]);
    expect(result.error).toContain("אין הרשאה");
  });

  it("throws when Make token or team_id is missing", () => {
    expect(() =>
      assertMakeConfigured({ ...READY_STATUS, has_token: false }),
    ).toThrow("Make.com לא מוגדר");

    expect(() =>
      assertMakeConfigured({ ...READY_STATUS, settings: {} }),
    ).toThrow("Make.com לא מוגדר");

    expect(() => assertMakeConfigured(null)).toThrow("Make.com לא מוגדר");
  });

  it("returns non-secret settings when configured", () => {
    expect(assertMakeConfigured(READY_STATUS)).toEqual({
      region: "eu2",
      templateScenarioId: "tpl-99",
    });

    expect(
      assertMakeConfigured({
        ...READY_STATUS,
        settings: { team_id: "42" },
      }),
    ).toEqual({
      region: "eu1",
      templateScenarioId: undefined,
    });
  });

  it("invokes make-api actions with tenant_id and never sends api_token", async () => {
    invokeMock.mockResolvedValue({ data: { success: true }, error: null });

    await invokeMakeApiForTenant("run_scenario", TENANT_ID, "eu2", {
      scenario_id: "123",
    });

    expect(invokeMock).toHaveBeenCalledWith("make-api", {
      body: {
        action: "run_scenario",
        tenant_id: TENANT_ID,
        region: "eu2",
        scenario_id: "123",
      },
    });
    const sentBody = invokeMock.mock.calls[0][1].body as Record<
      string,
      unknown
    >;
    expect(sentBody).not.toHaveProperty("api_token");
  });
});
