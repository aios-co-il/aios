import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tenantProviderRenderState } from "./tenantProviderRenderState";

const baseInput = {
  tenantSlug: "other",
  isLoadingSlug: false,
  tenantFromSlug: { id: "org-a", slug: "captain" },
  currentTenantId: "org-a",
  isActiveTenantSynced: true,
  isLoading: false,
  isBootstrapTimedOut: false,
  slugLookupRetrying: false,
  isSlugLookupError: false,
  currentTenant: { id: "org-a" },
  userTenant: null,
};

describe("tenantProviderRenderState", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("blocks the shell while a new URL slug is still resolving", () => {
    expect(tenantProviderRenderState(baseInput).bootstrapping).toBe(true);
  });

  it("releases the slug-route spinner after the bootstrap deadline", () => {
    expect(
      tenantProviderRenderState({
        ...baseInput,
        isLoadingSlug: true,
        isBootstrapTimedOut: true,
      }).bootstrapping,
    ).toBe(false);
  });

  it("does not expose the previous tenant id while the URL slug is unresolved", () => {
    expect(tenantProviderRenderState(baseInput).effectiveTenantId).toBeNull();
    expect(tenantProviderRenderState(baseInput).tenantContextReady).toBe(false);
  });

  it("keeps the error view path during a manual slug lookup retry", () => {
    expect(
      tenantProviderRenderState({
        ...baseInput,
        isLoadingSlug: true,
        slugLookupRetrying: true,
      }).bootstrapping,
    ).toBe(false);
  });
});
