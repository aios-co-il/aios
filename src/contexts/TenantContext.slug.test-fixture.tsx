import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { withTestQuery } from "@/test/withTestQuery";
import { TenantProvider, useTenant } from "./TenantContext";

export const authState = vi.hoisted(() => ({
  userId: "u1" as string | undefined,
}));

export const tenantLookup = vi.hoisted(() => ({
  mode: "found" as "found" | "empty" | "error",
  requestedSlug: null as string | null,
  pendingSlug: null as string | null,
}));

const captainTenant = {
  id: "org-m",
  name: "מרקטינג קפטן",
  slug: "captain",
};

const otherTenant = {
  id: "org-other",
  name: "Other Org",
  slug: "other",
};

function table(name: string) {
  const chain = {
    select: () => chain,
    eq: (column: string, value: string) => {
      if (column === "slug") {
        tenantLookup.requestedSlug = value;
      }
      return chain;
    },
    maybeSingle: () => {
      if (name !== "tenants") {
        return Promise.resolve({ data: null, error: null });
      }
      if (tenantLookup.mode === "error") {
        return Promise.resolve({
          data: null,
          error: { message: "lookup failed" },
        });
      }
      if (tenantLookup.mode === "empty") {
        return Promise.resolve({ data: null, error: null });
      }
      if (tenantLookup.pendingSlug === tenantLookup.requestedSlug) {
        return new Promise(() => undefined);
      }
      if (tenantLookup.requestedSlug === "other") {
        return Promise.resolve({ data: otherTenant, error: null });
      }
      return Promise.resolve({ data: captainTenant, error: null });
    },
    upsert: () => Promise.resolve({ error: null }),
  };
  return chain;
}

vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({
    userId: authState.userId,
    isLoading: false,
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (name: string) => table(name),
    auth: {
      getUser: () =>
        Promise.resolve({
          data: { user: authState.userId ? { id: authState.userId } : null },
        }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => undefined } },
      }),
    },
  },
}));

vi.mock("@/hooks/useUserPermissions", () => ({
  useUserPermissions: () => ({
    hasPermission: () => true,
    isLoading: false,
    isReady: true,
  }),
}));
vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isLoading: false, isReady: true }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));

export function Probe() {
  const { currentTenantId, isActiveTenantDbSynced } = useTenant();
  return <p>{`${currentTenantId}:${isActiveTenantDbSynced}`}</p>;
}

export function AuthLocation() {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
}

export function renderTenantRoute(url: string, withProtectedRoute = false) {
  window.history.replaceState(null, "", url);
  const page = withProtectedRoute ? (
    <ProtectedRoute>
      <Probe />
    </ProtectedRoute>
  ) : (
    <Probe />
  );

  return render(
    withTestQuery(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/auth" element={<AuthLocation />} />
          <Route
            path="/t/:tenantSlug/*"
            element={<TenantProvider>{page}</TenantProvider>}
          />
        </Routes>
      </MemoryRouter>,
    ),
  );
}

export function resetSlugLookupFixture() {
  authState.userId = "u1";
  tenantLookup.mode = "found";
  tenantLookup.requestedSlug = null;
  tenantLookup.pendingSlug = null;
  window.localStorage.clear();
}

export { screen };
