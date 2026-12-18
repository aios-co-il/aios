import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { useTenantSlugLookup } from "./useTenantSlugLookup";

const lookupResolvers: Array<(value: unknown) => void> = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () =>
            new Promise((resolve) => {
              lookupResolvers.push(resolve);
            }),
        }),
      }),
    }),
    auth: {
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => undefined } },
      }),
    },
  },
}));

describe("useTenantSlugLookup manual retry", () => {
  beforeEach(() => {
    lookupResolvers.length = 0;
  });

  it("exposes a retry spinner flag until refetch finishes", async () => {
    const { wrapper } = createTestQueryHarness();
    const { result } = renderHook(
      () => useTenantSlugLookup("captain", false, "u1"),
      { wrapper },
    );

    lookupResolvers[0]?.({ data: null, error: { message: "failed" } });
    await waitFor(() => {
      expect(result.current.isSlugLookupError).toBe(true);
    });

    const refetchPromise = result.current.refetchSlugLookup();
    await waitFor(() => {
      expect(result.current.slugLookupRetrying).toBe(true);
    });

    lookupResolvers[1]?.({ data: null, error: { message: "failed" } });
    await refetchPromise;
    await waitFor(() => {
      expect(result.current.slugLookupRetrying).toBe(false);
    });
  });
});
