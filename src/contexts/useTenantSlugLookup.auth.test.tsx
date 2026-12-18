import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import {
  tenantBySlugQueryKey,
  useTenantSlugLookup,
} from "./useTenantSlugLookup";

let authHandler:
  | ((event: string, session: { user: { id: string } } | null) => void)
  | undefined;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        }),
      }),
    }),
    auth: {
      onAuthStateChange: (handler: typeof authHandler) => {
        authHandler = handler;
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
    },
  },
}));

describe("useTenantSlugLookup auth invalidation", () => {
  beforeEach(() => {
    authHandler = undefined;
  });

  it("skips invalidate on TOKEN_REFRESHED for the same user", () => {
    const { queryClient, wrapper } = createTestQueryHarness();
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

    renderHook(() => useTenantSlugLookup("captain", false, "u1"), { wrapper });

    authHandler?.("TOKEN_REFRESHED", { user: { id: "u1" } });
    expect(invalidateQueries).not.toHaveBeenCalled();

    authHandler?.("SIGNED_OUT", null);
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: [tenantBySlugQueryKey],
    });
  });
});
