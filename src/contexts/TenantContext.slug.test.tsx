import {
  AuthLocation,
  Probe,
  authState,
  renderTenantRoute,
  resetSlugLookupFixture,
  tenantLookup,
} from "./TenantContext.slug.test-fixture";
import { TenantProvider } from "./TenantContext";
import userEvent from "@testing-library/user-event";
import { render, screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { withTestQuery } from "@/test/withTestQuery";

describe("TenantProvider slug lookup", () => {
  beforeEach(() => {
    resetSlugLookupFixture();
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

  it("shows a spinner instead of the previous tenant while a new slug resolves", async () => {
    window.localStorage.setItem("selectedTenantId", "org-m");
    window.localStorage.setItem("tenantSlugId_captain", "org-m");

    window.history.replaceState(null, "", "/t/captain/command-center");

    const { wrapper: TestQueryProvider } = createTestQueryHarness();
    const router = createMemoryRouter(
      [
        {
          path: "/t/:tenantSlug/*",
          element: (
            <TenantProvider>
              <Probe />
            </TenantProvider>
          ),
        },
      ],
      { initialEntries: ["/t/captain/command-center"] },
    );

    render(
      <TestQueryProvider>
        <RouterProvider router={router} />
      </TestQueryProvider>,
    );

    await screen.findByText("org-m:true");
    expect(document.querySelector(".animate-spin")).not.toBeInTheDocument();

    tenantLookup.pendingSlug = "other";
    await router.navigate("/t/other/command-center");

    await waitFor(() => {
      expect(document.querySelector(".animate-spin")).toBeInTheDocument();
    });
    expect(screen.queryByText("org-m:true")).not.toBeInTheDocument();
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

  it("keeps the lookup error view visible during retry", async () => {
    const user = userEvent.setup();
    tenantLookup.mode = "error";

    renderTenantRoute("/t/captain/command-center");

    const retry = await screen.findByRole("button", { name: "ניסיון חוזר" });
    tenantLookup.mode = "found";
    tenantLookup.pendingSlug = "captain";
    await user.click(retry);

    await waitFor(() => {
      expect(screen.getByRole("status", { name: "טוען" })).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "ניסיון חוזר" })).toBeDisabled();
    expect(screen.queryByText("org-m:true")).not.toBeInTheDocument();
  });

  it("sends a signed-out visitor to auth when slug lookup stalls", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      authState.userId = undefined;
      tenantLookup.pendingSlug = "captain";

      renderTenantRoute("/t/captain/command-center", true);

      await vi.advanceTimersByTimeAsync(8000);

      expect(
        await screen.findByText(
          `/auth?next=${encodeURIComponent("/t/captain/command-center")}`,
        ),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
