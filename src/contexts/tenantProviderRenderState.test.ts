import { describe, expect, it } from "vitest";
import { tenantProviderRenderState } from "./tenantProviderRenderState";

describe("tenantProviderRenderState", () => {
  it("blocks the shell while a new URL slug is still resolving", () => {
    expect(
      tenantProviderRenderState({
        tenantSlug: "other",
        isLoadingSlug: false,
        tenantFromSlug: { id: "org-a", slug: "captain" },
        currentTenantId: "org-a",
        isActiveTenantSynced: true,
        isLoading: false,
        isBootstrapTimedOut: false,
        currentTenant: { id: "org-a" },
        userTenant: null,
      }).bootstrapping,
    ).toBe(true);
  });
});
