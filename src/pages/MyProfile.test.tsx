import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { withTestQuery } from "@/test/withTestQuery";
import MyProfile from "./MyProfile";

const state = vi.hoisted(() => ({
  fetch: vi.fn<typeof fetch>(),
  rows: {} as Record<string, unknown>,
  // Never reset: a name reused by a later test would get the old channel.
  channels: 0,
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "user-1" }),
}));
vi.mock("@/components/MFASettings", () => ({ MFASettings: () => null }));
vi.mock("@/components/AddressGenderSettings", () => ({
  AddressGenderSettings: () => null,
}));
vi.mock("@/components/carmen/personas/PersonaSwitcher", () => ({
  PersonaSwitcher: () => null,
}));
vi.mock("@/components/carmen/personas/CarmenCharacterEditor", () => ({
  CarmenCharacterEditor: () => null,
}));
vi.mock("@/components/carmen-command/PersonalApiKeyCard", () => ({
  PersonalApiKeyCard: () => null,
}));
vi.mock("@/components/ChangePasswordForm", () => ({
  ChangePasswordForm: () => null,
}));
vi.mock("@/components/CalendarIframeSettings", () => ({
  CalendarIframeSettings: () => null,
}));
vi.mock("@/components/CalendarSharingSettings", () => ({
  CalendarSharingSettings: () => null,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: createClient<Database>("https://profile.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (...args) => state.fetch(...args) },
  }),
}));

beforeEach(() => {
  state.fetch.mockReset();
  state.fetch.mockImplementation(async (input) => respond(String(input)));
  // The shared client hands back an existing channel of the same name, and
  // removeChannel is stubbed, so a later test would get an already-subscribed
  // channel. A unique name per call keeps each subscription fresh.
  const channel = supabase.channel.bind(supabase);
  vi.spyOn(supabase, "channel").mockImplementation((name, opts) => {
    state.channels += 1;
    return channel(`${name}-${state.channels}`, opts);
  });
  vi.spyOn(supabase, "removeChannel").mockResolvedValue("ok");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("MyProfile page", () => {
  it("shows a campaigner's details, agencies, active clients and pay", async () => {
    state.rows = {
      profiles: {
        id: "user-1",
        email: "dana@acme.test",
        full_name: "Dana Profile",
        campaigner_id: "camp-1",
        sales_person_id: null,
        campaigners: {
          full_name: "Dana Levi",
          phone: "050-1234567",
          folder_link: "https://drive.test/dana",
          active: true,
          notes: "Prefers mornings",
        },
      },
      client_team: [
        assignment("a1", "Alpha", "active", 1500),
        assignment("a2", "Beta", "onboarding", 500),
        assignment("a3", "Gamma", "ended", 900),
      ],
      campaigner_agencies: [{ agencies: { id: "ag-1", name: "North" } }],
      user_managed_agencies: [
        { agencies: { id: "ag-1", name: "North" } },
        { agencies: { id: "ag-2", name: "South" } },
      ],
    };
    const user = userEvent.setup();
    render(withTestQuery(<MyProfile />));

    expect(await screen.findByText("Dana Levi")).toBeInTheDocument();
    expect(screen.getByText("פעיל")).toBeInTheDocument();
    expect(screen.getByText("dana@acme.test")).toBeInTheDocument();
    expect(screen.getByText("050-1234567")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "קישור לתיקיה" })).toHaveAttribute(
      "href",
      "https://drive.test/dana",
    );
    expect(screen.getByText("Prefers mornings")).toBeInTheDocument();
    expect(await screen.findByText("South")).toBeInTheDocument();
    expect(screen.getAllByText("North")).toHaveLength(1);
    expect(
      await screen.findByText(/לקוחות משויכים \(\s*2\s*\)/),
    ).toBeInTheDocument();
    expect(screen.getByText('סה"כ תשלום: ₪2,000')).toBeInTheDocument();
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /לקוחות משויכים/ }));

    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("בקליטה")).toBeInTheDocument();
    expect(screen.queryByText("Gamma")).not.toBeInTheDocument();
    expect(screen.getAllByText("מנהל קמפיינים")).toHaveLength(2);
    expect(screen.getAllByText("התחלה: 01/11/2026")).toHaveLength(2);
    expect(screen.getByText("₪1,500")).toBeInTheDocument();
  });

  it("shows a sales person's details, agencies and leads", async () => {
    state.rows = {
      profiles: {
        id: "user-1",
        email: "omer@acme.test",
        full_name: "Omer Profile",
        campaigner_id: null,
        sales_person_id: "sp-1",
        campaigners: null,
      },
      sales_people: {
        id: "sp-1",
        full_name: "Omer Cohen",
        email: "omer@acme.test",
        phone: "052-7654321",
        folder_link: null,
        active: false,
        notes: null,
      },
      sales_person_agencies: [{ agencies: { id: "ag-3", name: "East" } }],
      leads: [
        {
          id: "l1",
          company_name: "Lead Co",
          status: "new",
          contact_name: "Ron",
          email: "ron@lead.test",
          phone: "03-5555555",
          agencies: { name: "East" },
        },
      ],
    };
    const user = userEvent.setup();
    render(withTestQuery(<MyProfile />));

    expect(await screen.findByText("Omer Cohen")).toBeInTheDocument();
    expect(screen.getByText("לא פעיל")).toBeInTheDocument();
    expect(await screen.findByText("לידים שלי (1)")).toBeInTheDocument();
    expect(await screen.findByText("East")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /לידים שלי/ }));

    expect(screen.getByText("Lead Co")).toBeInTheDocument();
    expect(screen.getByText("Ron")).toBeInTheDocument();
    expect(screen.getByText("ron@lead.test")).toBeInTheDocument();
    expect(screen.getAllByText("East")).toHaveLength(2);
  });

  it("says when a campaigner has no clients", async () => {
    state.rows = {
      profiles: {
        id: "user-1",
        email: "new@acme.test",
        full_name: "New Person",
        campaigner_id: "camp-2",
        sales_person_id: null,
        campaigners: { full_name: "New Person", active: true },
      },
      client_team: [],
      campaigner_agencies: [],
      user_managed_agencies: [],
    };
    const user = userEvent.setup();
    render(withTestQuery(<MyProfile />));

    await user.click(
      await screen.findByRole("button", { name: /לקוחות משויכים/ }),
    );

    expect(screen.getByText("אין לקוחות משויכים")).toBeInTheDocument();
  });
});

/** A client_team row with its client. */
function assignment(id: string, name: string, status: string, pay: number) {
  return {
    id,
    campaigner_payment: pay,
    role_on_account: "מנהל קמפיינים",
    allocation_percent: 50,
    start_date: "2026-11-01",
    end_date: null,
    notes: null,
    clients: { id: `c-${id}`, name, status, agencies: { name: "North" } },
  };
}

/** Answer each table's REST read from the scenario rows. */
function respond(url: string): Response {
  const table = new URL(url).pathname.split("/").pop() ?? "";
  return Response.json(state.rows[table] ?? []);
}
