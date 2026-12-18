import { describe, expect, it } from "vitest";
import { tenantSlugLookupUserChanged } from "./tenantSlugAuthInvalidation";

describe("tenantSlugLookupUserChanged", () => {
  it("ignores token refresh for the same user", () => {
    expect(tenantSlugLookupUserChanged("u1", "u1")).toBe(false);
  });

  it("detects sign-in, sign-out and user switches", () => {
    expect(tenantSlugLookupUserChanged(undefined, "u1")).toBe(true);
    expect(tenantSlugLookupUserChanged("u1", null)).toBe(true);
    expect(tenantSlugLookupUserChanged("u1", "u2")).toBe(true);
  });
});
