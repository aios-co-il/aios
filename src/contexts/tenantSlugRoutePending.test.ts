import { describe, expect, it } from "vitest";
import { isTenantSlugRoutePending } from "./tenantSlugRoutePending";

describe("isTenantSlugRoutePending", () => {
  it("is false when there is no tenant slug in the URL", () => {
    expect(
      isTenantSlugRoutePending({
        tenantSlug: null,
        isLoadingSlug: true,
        tenantFromSlug: { slug: "captain" },
      }),
    ).toBe(false);
  });

  it("stays true while loading or when cached data is for another slug", () => {
    expect(
      isTenantSlugRoutePending({
        tenantSlug: "other",
        isLoadingSlug: true,
        tenantFromSlug: { slug: "captain" },
      }),
    ).toBe(true);
    expect(
      isTenantSlugRoutePending({
        tenantSlug: "other",
        isLoadingSlug: false,
        tenantFromSlug: { slug: "captain" },
      }),
    ).toBe(true);
  });

  it("is false once the resolved row matches the URL slug", () => {
    expect(
      isTenantSlugRoutePending({
        tenantSlug: "captain",
        isLoadingSlug: false,
        tenantFromSlug: { slug: "captain", id: "org-m" },
      }),
    ).toBe(false);
  });
});
