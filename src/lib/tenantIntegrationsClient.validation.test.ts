import { describe, expect, it } from "vitest";
import { isTenantIntegrationRow } from "./tenantIntegrationsClient";

const identity = {
  id: "integration",
  tenant_id: "tenant",
  integration_type: "telegram",
};

describe("selected integration row validation", () => {
  it("retains the existing string and nullish field rules", () => {
    for (const row of [
      identity,
      { ...identity, user_id: null, settings: null },
      { ...identity, user_id: "", settings: {} },
      {
        ...identity,
        user_id: "user",
        settings: { nested: [1, null, "value"] },
      },
      { id: "", tenant_id: "", integration_type: "" },
    ]) {
      expect(isTenantIntegrationRow(row)).toBe(true);
    }
  });

  it("rejects malformed identities and non-object settings", () => {
    for (const row of [
      null,
      [],
      "integration",
      {},
      { ...identity, id: 1 },
      { ...identity, tenant_id: null },
      { ...identity, integration_type: false },
      { ...identity, user_id: 42 },
      { ...identity, settings: [] },
      { ...identity, settings: "serialized" },
      { ...identity, settings: 42 },
    ]) {
      expect(isTenantIntegrationRow(row)).toBe(false);
    }
  });

  it("checks without stripping or replacing the original row or settings", () => {
    const settings = { provider_extension: [1, "value"] };
    const row = {
      ...identity,
      settings,
      display_name: "Custom",
      extra_column: { kept: true },
    };
    const before = structuredClone(row);

    expect(isTenantIntegrationRow(row)).toBe(true);
    expect(row).toEqual(before);
    expect(row.settings).toBe(settings);
  });
});
