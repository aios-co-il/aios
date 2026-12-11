import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { withTestQuery } from "@/test/withTestQuery";
import Users from "./Users";

const state = vi.hoisted(() => ({
  fetch: vi.fn<typeof fetch>(),
  role: { isOwner: true, isSuperAdmin: false },
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ ...state.role, userId: "owner-1" }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({
    tenantId: "tenant-1",
    tenant: { id: "tenant-1", name: "Acme" },
  }),
}));
vi.mock("@/hooks/useTerminology", () => ({
  useTerminology: () => ({ t: (key: string) => key }),
}));
vi.mock("@/contexts/ViewAsContext", () => ({
  useViewAs: () => ({ setViewAs: vi.fn() }),
}));
vi.mock("@/contexts/AgencyContext", () => ({
  useAgency: () => ({ setSelectedAgency: vi.fn() }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t/acme/${path}` }),
}));
vi.mock("@/components/UsersPage/InactiveMembersCard", () => ({
  InactiveMembersCard: () => null,
}));
vi.mock("@/components/forms/AddTenantForm", () => ({
  AddTenantForm: () => null,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: createClient<Database>("https://users.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (...args) => state.fetch(...args) },
  }),
}));

const rowsByTable: Record<string, unknown> = {
  tenant_users: [{ user_id: "user-1", role: "owner", tenant_id: "tenant-1" }],
  profiles: [
    profile("user-1", "dana@acme.test", "Dana Levi"),
    profile("user-2", "omer@acme.test", "Omer Cohen"),
  ],
  user_roles: [
    { user_id: "user-1", role: "owner", tenant_id: "tenant-1" },
    { user_id: "user-2", role: "campaigner", tenant_id: "tenant-1" },
  ],
  agencies: [{ id: "agency-1", name: "North" }],
};

beforeEach(() => {
  state.role = { isOwner: true, isSuperAdmin: false };
  state.fetch.mockReset();
  state.fetch.mockImplementation(async (input) => respond(String(input)));
  vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
    data: { session: { access_token: "token-1" } },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Users page", () => {
  it("lists the organization's members and filters them by search", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText("Dana Levi")).toBeTruthy();
    expect(screen.getByText("Omer Cohen")).toBeTruthy();
    expect(screen.getByText("2 משתמשים בAcme")).toBeTruthy();

    await user.type(screen.getByPlaceholderText("שם או אימייל..."), "omer");

    expect(screen.queryByText("Dana Levi")).toBeNull();
    expect(screen.getByText("1 משתמשים בAcme")).toBeTruthy();
  });

  it("invites a member to the current organization", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Dana Levi");

    await user.click(screen.getByRole("button", { name: "הזמן משתמש חדש" }));
    await user.type(screen.getByLabelText("אימייל משתמש"), "new@acme.test");
    await user.type(screen.getByLabelText("שם מלא (אופציונלי)"), "New Person");
    await user.click(screen.getByRole("button", { name: "שלח הזמנה" }));

    await waitFor(() => expect(inviteBodies()).toHaveLength(1));
    expect(inviteBodies()[0]).toMatchObject({
      email: "new@acme.test",
      fullName: "New Person",
      role: "campaigner",
      agencyIds: [],
      clientIds: [],
      modulePermissions: [
        "dashboard",
        "clients",
        "tasks",
        "chat",
        "time_tracking",
      ],
      tenantId: "tenant-1",
      skipEmail: false,
      updateProfileTeamLinks: true,
    });
  });

  it("shows no members to someone who is neither owner nor super admin", () => {
    state.role = { isOwner: false, isSuperAdmin: false };
    renderPage();

    expect(screen.getByText("אין הרשאה")).toBeTruthy();
    expect(screen.queryByText("ניהול משתמשים")).toBeNull();
  });
});

/** Renders the page inside a router and its own query cache. */
function renderPage() {
  render(
    withTestQuery(
      <MemoryRouter>
        <Users />
      </MemoryRouter>,
    ),
  );
}

/** A profile row as the users query selects it. */
function profile(id: string, email: string, fullName: string) {
  return {
    id,
    email,
    full_name: fullName,
    status: "active",
    campaigner_id: null,
    sales_person_id: null,
    campaigners: null,
    sales_people: null,
  };
}

/** Answers PostgREST reads by table and the invite function with success. */
function respond(url: string): Response {
  const { pathname } = new URL(url);
  if (pathname.endsWith("/functions/v1/invite-user")) {
    return json({ success: true, emailSent: true });
  }
  const table = pathname.split("/").pop() ?? "";
  return json(rowsByTable[table] ?? []);
}

/** A JSON response the Supabase client accepts. */
function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });
}

/** Bodies sent to the invite-user edge function, in order. */
function inviteBodies(): Array<Record<string, unknown>> {
  return state.fetch.mock.calls
    .filter(([input]) => String(input).includes("/functions/v1/invite-user"))
    .map(([, init]) => JSON.parse(String(init?.body)));
}
