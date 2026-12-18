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

describe("useTenantSlugLookup retry scope", () => {
  beforeEach(() => {
    lookupResolvers.length = 0;
  });

  it("clears a pending retry when the slug changes", async () => {
    const { wrapper } = createTestQueryHarness();
    const { result, rerender } = renderHook(
      ({ slug }) => useTenantSlugLookup(slug, false, "u1"),
      { wrapper, initialProps: { slug: "captain" as string | null } },
    );

    lookupResolvers[0]?.({ data: null, error: { message: "failed" } });
    await waitFor(() => {
      expect(result.current.isSlugLookupError).toBe(true);
    });

    const refetchPromise = result.current.refetchSlugLookup();
    await waitFor(() => {
      expect(result.current.slugLookupRetrying).toBe(true);
    });

    rerender({ slug: "other" });
    await waitFor(() => {
      expect(result.current.slugLookupRetrying).toBe(false);
    });

    lookupResolvers[1]?.({ data: null, error: { message: "failed" } });
    await refetchPromise;
    lookupResolvers[2]?.({ data: null, error: { message: "failed" } });
    await waitFor(() => {
      expect(result.current.isSlugLookupError).toBe(true);
      expect(result.current.slugLookupRetrying).toBe(false);
    });
  });
});
