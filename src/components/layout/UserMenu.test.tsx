import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { UserMenu } from "./UserMenu";

const signOut = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut } },
}));
vi.mock("@/hooks/useAccessibleMenuModules", () => ({
  useAccessibleMenuModules: () => ({ groups: [] }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => path }),
}));

describe("UserMenu sign-out", () => {
  const assign = vi.fn();

  beforeEach(() => {
    vi.spyOn(window.location, "assign").mockImplementation(assign);
    localStorage.setItem("sb-old-auth-token", '{"refresh_token":"old"}');
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it.each([
    ["succeeds", null],
    ["fails", new Error("network")],
  ])(
    "opens the site's home page with no session left when it %s",
    async (_, error) => {
      signOut.mockResolvedValue({ error });
      const user = userEvent.setup();
      render(
        withTestQuery(
          <MemoryRouter>
            <UserMenu />
          </MemoryRouter>,
        ),
      );

      await user.click(screen.getByRole("button", { name: "תפריט מערכת" }));
      await user.click(await screen.findByRole("menuitem", { name: "התנתק" }));

      await waitFor(() => expect(assign).toHaveBeenCalledWith("/"));
      expect(localStorage.getItem("sb-old-auth-token")).toBeNull();
    },
  );
});
