import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { withTestQuery } from "@/test/withTestQuery";
import { TenantProvider, useTenant } from "./TenantContext";

const authState = vi.hoisted(() => ({
  userId: "u1" as string | undefined,
}));
const tenantLookup = vi.hoisted(() => ({
  mode: "found" as "found" | "empty" | "error",
}));

const captainTenant = {
  id: "org-m",
  name: "מרקטינג קפטן",
  slug: "captain",
};

function table(name: string) {
  const chain = {
    select: () => chain,
    eq: () => chain,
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

function Probe() {
  const { currentTenantId, isActiveTenantDbSynced } = useTenant();
  return <p>{`${currentTenantId}:${isActiveTenantDbSynced}`}</p>;
}

function AuthLocation() {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
}

function renderTenantRoute(url: string, withProtectedRoute = false) {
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

describe("TenantProvider slug lookup", () => {
  beforeEach(() => {
    authState.userId = "u1";
    tenantLookup.mode = "found";
    window.localStorage.clear();
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("sends a signed-out visitor on a valid slug to sign in with next=", async () => {
    authState.userId = undefined;
    tenantLookup.mode = "empty";

    renderTenantRoute("/t/captain/command-center", true);

    expect(
      await screen.findByText(
        `/auth?next=${encodeURIComponent("/t/captain/command-center")}`,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/לא ניתן לגשת לארגון/)).not.toBeInTheDocument();
  });

  it("sends a signed-out visitor on an unknown slug to sign in", async () => {
    authState.userId = undefined;
    tenantLookup.mode = "empty";

    renderTenantRoute("/t/missing-org/dashboard", true);

    expect(
      await screen.findByText(
        `/auth?next=${encodeURIComponent("/t/missing-org/dashboard")}`,
      ),
    ).toBeInTheDocument();
  });

  it("sends a signed-out visitor to sign in when slug lookup errors", async () => {
    authState.userId = undefined;
    tenantLookup.mode = "error";

    renderTenantRoute("/t/captain/command-center", true);

    expect(
      await screen.findByText(
        `/auth?next=${encodeURIComponent("/t/captain/command-center")}`,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "ניסיון חוזר" }),
    ).not.toBeInTheDocument();
  });

  it("shows retry instead of not-found when the slug lookup fails", async () => {
    tenantLookup.mode = "error";

    renderTenantRoute("/t/captain/command-center");

    expect(
      await screen.findByRole("button", { name: "ניסיון חוזר" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/לא ניתן לגשת לארגון/)).not.toBeInTheDocument();
  });

  it("shows not-found for a signed-in user when the slug lookup is empty", async () => {
    tenantLookup.mode = "empty";

    renderTenantRoute("/t/missing-org/dashboard");

    expect(await screen.findByText(/לא ניתן לגשת לארגון/)).toBeInTheDocument();
  });

  it("resolves the tenant after sign-in following a signed-out empty lookup", async () => {
    authState.userId = undefined;
    tenantLookup.mode = "empty";

    const { rerender } = renderTenantRoute("/t/captain/command-center", true);

    await screen.findByText(
      `/auth?next=${encodeURIComponent("/t/captain/command-center")}`,
    );

    authState.userId = "u1";
    tenantLookup.mode = "found";

    rerender(
      withTestQuery(
        <MemoryRouter initialEntries={["/t/captain/command-center"]}>
          <Routes>
            <Route path="/auth" element={<AuthLocation />} />
            <Route
              path="/t/:tenantSlug/*"
              element={
                <TenantProvider>
                  <ProtectedRoute>
                    <Probe />
                  </ProtectedRoute>
                </TenantProvider>
              }
            />
          </Routes>
        </MemoryRouter>,
      ),
    );

    await waitFor(() => {
      expect(screen.getByText("org-m:true")).toBeInTheDocument();
    });
  });

  it("retries slug lookup from the error state", async () => {
    const user = userEvent.setup();
    tenantLookup.mode = "error";

    renderTenantRoute("/t/captain/command-center");

    const retry = await screen.findByRole("button", { name: "ניסיון חוזר" });
    tenantLookup.mode = "found";
    await user.click(retry);

    expect(await screen.findByText("org-m:true")).toBeInTheDocument();
  });
});
