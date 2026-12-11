import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { Database } from "@/integrations/supabase/types";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { MenuItem } from "@/hooks/useMenuItems";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { AppSidebar } from "./AppSidebar";
import { menuItem } from "./AppSidebar.test-fixture";

const state = vi.hoisted(() => ({
  fetch: vi.fn<typeof fetch>(),
  denied: new Set<string>(),
  menuItems: [] as Array<MenuItem>,
  tenants: [] as Array<{
    tenant_id: string;
    tenants: { id: string; name: string };
  }>,
  webView: false,
  loading: false,
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/useUserPermissions", () => ({
  useUserPermissions: () => ({
    hasPermission: (key: string) => !state.denied.has(key),
    isLoading: state.loading,
  }),
}));
vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ logoUrl: null }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({
    buildPath: (path: string) => `/t/acme/${path.replace(/^\//, "")}`,
  }),
}));
vi.mock("@/hooks/useMenuItems", () => ({
  useMenuItems: () => ({ menuItems: state.menuItems, isLoading: false }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "user-1" }),
}));
vi.mock("@/contexts/TenantContext", () => ({
  useTenant: () => ({ currentTenantId: "tenant-1" }),
}));
vi.mock("@/contexts/AgencyContext", () => ({
  useAgency: () => ({
    selectedAgency: "all",
    setSelectedAgency: vi.fn(),
    agencies: [],
  }),
}));
vi.mock("@/lib/carmenAppWebView", () => ({
  isCarmenAppWebView: () => state.webView,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: createClient<Database>("https://sidebar.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (...args) => state.fetch(...args) },
  }),
}));

const location = { href: "", pathname: "/t/acme/clients" };

beforeEach(() => {
  stubRadixPointer();
  state.denied = new Set();
  state.menuItems = [];
  state.webView = false;
  state.loading = false;
  state.tenants = [
    { tenant_id: "tenant-1", tenants: { id: "tenant-1", name: "Acme" } },
  ];
  state.fetch.mockReset();
  state.fetch.mockImplementation(async (input) => respond(String(input)));
  location.href = "";
  location.pathname = "/t/acme/clients";
  vi.stubGlobal("location", location);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AppSidebar", () => {
  it("shows the daily tab's permitted, visible links with custom labels", async () => {
    state.denied = new Set(["time_tracking"]);
    state.menuItems = [
      menuItem("chat", { is_visible: false }),
      menuItem("clients", { custom_label: "הלקוחות שלי" }),
    ];
    renderSidebar("/t/acme/tasks");

    expect(
      await screen.findByRole("link", { name: "הלקוחות שלי" }),
    ).toHaveAttribute("href", "/t/acme/clients");
    expect(screen.getByRole("link", { name: "בית" })).toHaveAttribute(
      "href",
      "/t/acme/home",
    );
    expect(
      screen.queryByRole("link", { name: "מעקב זמני עבודה" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "צ'אט" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "ניהול" }),
    ).not.toBeInTheDocument();
    expect(await screen.findByText("Acme")).toBeInTheDocument();
  });

  it("opens the tab of the current route and switches tabs", async () => {
    const user = userEvent.setup();
    renderSidebar("/t/acme/leads");

    expect(
      await screen.findByRole("link", { name: "לידים" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "שיווק" }));
    expect(await screen.findByRole("link", { name: "Gmail" })).toHaveAttribute(
      "href",
      "/t/acme/gmail",
    );
    expect(
      screen.queryByRole("link", { name: "לידים" }),
    ).not.toBeInTheDocument();
  });

  it("applies Visual Workspace tab, section and module overrides", async () => {
    state.menuItems = [
      menuItem("tab:sales", { custom_label: "מכירות שלנו" }),
      menuItem("section:daily:צוות", { custom_label: "האנשים" }),
      menuItem("gmail", { parent_menu_key: "tab:daily:לקוחות" }),
      menuItem("leads", { parent_menu_key: "tab:daily:חדש" }),
    ];
    const user = userEvent.setup();
    renderSidebar("/t/acme/tasks");

    expect(
      await screen.findByRole("button", { name: "מכירות שלנו" }),
    ).toBeInTheDocument();
    expect(screen.getByText("האנשים")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gmail" })).toBeInTheDocument();
    expect(screen.getByText("חדש")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "לידים" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "שיווק" }));
    expect(
      screen.queryByRole("link", { name: "Gmail" }),
    ).not.toBeInTheDocument();
  });

  it("switches organization, saving it as active and keeping the module", async () => {
    addBeta();
    const user = userEvent.setup();
    renderSidebar("/t/acme/clients");

    await user.click(await screen.findByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Beta" }));

    await waitFor(() => expect(location.href).toBe("/t/beta/clients"));
    const upsert = state.fetch.mock.calls.find(([url]) =>
      String(url).includes("/user_active_tenant"),
    );
    expect(upsert?.[1]?.method).toBe("POST");
    expect(JSON.parse(String(upsert?.[1]?.body))).toMatchObject({
      user_id: "user-1",
      tenant_id: "tenant-2",
    });
  });

  it("does not save the active organization inside the Carmen app", async () => {
    state.webView = true;
    addBeta();
    const user = userEvent.setup();
    renderSidebar("/t/acme/clients");

    await user.click(await screen.findByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Beta" }));

    await waitFor(() => expect(location.href).toBe("/t/beta/clients"));
    expect(
      state.fetch.mock.calls.some(([url]) =>
        String(url).includes("/user_active_tenant"),
      ),
    ).toBe(false);
  });

  it("keeps the old organization when saving the active one fails", async () => {
    addBeta();
    state.fetch.mockImplementation(async (input) =>
      String(input).includes("/user_active_tenant")
        ? Response.json({ message: "denied" }, { status: 403 })
        : respond(String(input)),
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    renderSidebar("/t/acme/clients");

    await user.click(await screen.findByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Beta" }));

    await waitFor(() => expect(console.error).toHaveBeenCalled());
    expect(location.href).toBe("");
  });

  it("loads the organizations while the sidebar is collapsed", async () => {
    renderSidebar("/t/acme/clients", false);

    await waitFor(() =>
      expect(state.fetch.mock.calls.join()).toContain("/tenant_users"),
    );
  });

  it("stops catching the install prompt once the sidebar unmounts", async () => {
    renderSidebar("/t/acme/clients");
    await screen.findByRole("link", { name: "בית" });

    const whileMounted = new Event("beforeinstallprompt", { cancelable: true });
    window.dispatchEvent(whileMounted);
    expect(whileMounted.defaultPrevented).toBe(true);

    cleanup();
    const afterUnmount = new Event("beforeinstallprompt", { cancelable: true });
    window.dispatchEvent(afterUnmount);
    expect(afterUnmount.defaultPrevented).toBe(false);
  });

  it("keeps the same sidebar root while permissions finish loading", async () => {
    state.loading = true;
    const view = renderSidebar("/t/acme/clients");
    const root = document.querySelector('[data-side="right"]');
    expect(root).not.toBeNull();

    state.loading = false;
    view.rerender();

    await screen.findByRole("link", { name: "בית" });
    expect(document.querySelector('[data-side="right"]')).toBe(root);
  });
});

/** Render the sidebar at a route inside the providers it needs. */
function renderSidebar(route: string, open = true) {
  const { wrapper } = createTestQueryHarness();
  const tree = (
    <MemoryRouter initialEntries={[route]}>
      <SidebarProvider defaultOpen={open}>
        <AppSidebar />
      </SidebarProvider>
    </MemoryRouter>
  );
  const view = render(tree, { wrapper });
  return { rerender: () => view.rerender(tree) };
}

/** Give the user a second organization, Beta. */
function addBeta() {
  state.tenants.push({
    tenant_id: "tenant-2",
    tenants: { id: "tenant-2", name: "Beta" },
  });
}

/** Answer the REST calls the sidebar makes. */
function respond(url: string): Response {
  if (url.includes("/tenant_users")) {
    return Response.json(state.tenants);
  }
  if (url.includes("/tenants")) {
    const id = new URL(url).searchParams.get("id")?.replace("eq.", "");
    return Response.json({ slug: id === "tenant-2" ? "beta" : "acme" });
  }
  return Response.json(null, { status: 201 });
}
