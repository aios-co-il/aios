import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { useUserRole } from "./useUserRole";

vi.mock("./useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: null }),
}));
vi.mock("@/contexts/ViewAsContext", () => ({
  useViewAs: () => ({ isViewingAs: false, viewAsUserId: null }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: null } }) },
    from: () => ({
      select: () => ({
        eq: () => ({ or: async () => ({ data: [], error: null }) }),
      }),
    }),
  },
}));

describe("useUserRole without a tenant", () => {
  it("does not report bootstrap loading while tenant-scoped queries are disabled", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { result } = renderHook(() => useUserRole(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    await waitFor(() => expect(result.current.isReady).toBe(true));
    expect(result.current.isLoading).toBe(false);
  });
});
