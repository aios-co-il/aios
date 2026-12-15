import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { Database } from "@/integrations/supabase/types";
import { withTestQuery } from "@/test/withTestQuery";
import Gmail from "./Gmail";

const state = vi.hoisted(() => ({
  fetch: vi.fn<typeof fetch>(),
  connected: true,
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "user-1" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t/acme/${path}` }),
}));
vi.mock("@/components/gmail/ProcessInvoicesDialog", () => ({
  ProcessInvoicesDialog: () => null,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: createClient<Database>("https://gmail.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (...args) => state.fetch(...args) },
  }),
}));

const rowsByTable: Record<string, unknown> = {
  gmail_categories: [
    { id: "cat-1", name: "Invoices", color: "#f00", gmail_label_id: null },
  ],
  gmail_blocked_senders: [{ email_address: "Spam@Junk.test" }],
  gmail_allowed_labels: [{ label_id: "INBOX" }],
  gmail_category_rules: [
    { subject_pattern: "monthly invoice", category_id: "cat-1" },
  ],
  gmail_message_categories: [],
};

const messages = [
  message("m-1", "Dana <dana@acme.test>", "Monthly invoice"),
  message("m-2", "Spam <spam@junk.test>", "Win now"),
  message("m-3", "Omer <omer@acme.test>", "Lunch"),
];

beforeEach(() => {
  state.connected = true;
  state.fetch.mockReset();
  state.fetch.mockImplementation(async (input, init) =>
    respond(String(input), init),
  );
});

afterEach(cleanup);

describe("Gmail page", () => {
  it("asks to connect when Gmail is not connected", async () => {
    state.connected = false;
    renderPage();

    expect(await screen.findByText("Gmail לא מחובר")).toBeTruthy();
    expect(listBodies()).toHaveLength(0);
  });

  it("lists inbox messages without blocked senders and tags rule matches", async () => {
    renderPage();

    expect(await screen.findByText("Monthly invoice")).toBeTruthy();
    expect(screen.getByText("Lunch")).toBeTruthy();
    expect(screen.queryByText("Win now")).toBeNull();
    expect(screen.getByText("Dana")).toBeTruthy();
    expect(screen.getAllByText("Invoices").length).toBeGreaterThan(1);
    expect(listBodies()[0]).toEqual({
      action: "list",
      query: "",
      maxResults: 25,
      labelIds: ["INBOX"],
    });
  });

  it("searches by subject rules when a category is chosen", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Monthly invoice");

    await user.click(screen.getByRole("button", { name: "Invoices" }));

    await waitFor(() =>
      expect(listBodies().at(-1)).toMatchObject({
        query: 'subject:"monthly invoice"',
        labelIds: ["INBOX"],
      }),
    );
  });

  it("sends a new email from the compose dialog", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Monthly invoice");

    await user.click(screen.getByRole("button", { name: "מייל חדש" }));
    await user.type(screen.getByPlaceholderText("אל:"), "x@acme.test");
    await user.type(screen.getByPlaceholderText("נושא:"), "Hello");
    await user.type(screen.getByPlaceholderText("תוכן ההודעה..."), "Body");
    await user.click(screen.getByRole("button", { name: "שלח" }));

    await waitFor(() =>
      expect(apiBodies().some((body) => body.action === "send")).toBe(true),
    );
    expect(apiBodies().find((body) => body.action === "send")).toEqual({
      action: "send",
      to: "x@acme.test",
      subject: "Hello",
      body: "Body",
    });
  });
});

/** Renders the page inside a router and its own query cache. */
function renderPage() {
  render(
    withTestQuery(
      <MemoryRouter>
        <Gmail />
      </MemoryRouter>,
    ),
  );
}

/** A message as gmail-api lists it. */
function message(id: string, from: string, subject: string) {
  return {
    id,
    threadId: `t-${id}`,
    snippet: `${subject} snippet`,
    labelIds: ["INBOX"],
    from,
    to: "me@acme.test",
    subject,
    date: "2026-12-01T10:00:00Z",
    isUnread: false,
  };
}

/** Answers PostgREST reads by table and the Gmail edge functions. */
function respond(url: string, init?: RequestInit): Response {
  const { pathname } = new URL(url);
  if (pathname.endsWith("/functions/v1/gmail-auth")) {
    return json({ connected: state.connected, google_email: "me@acme.test" });
  }
  if (pathname.endsWith("/functions/v1/gmail-api")) {
    const body = JSON.parse(String(init?.body));
    return json(body.action === "list" ? { messages } : { ok: true });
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

/** Bodies sent to gmail-api, in order. */
function apiBodies(): Array<Record<string, unknown>> {
  return state.fetch.mock.calls
    .filter(([input]) => String(input).includes("/functions/v1/gmail-api"))
    .map(([, init]) => JSON.parse(String(init?.body)));
}

/** List requests sent to gmail-api, in order. */
function listBodies(): Array<Record<string, unknown>> {
  return apiBodies().filter((body) => body.action === "list");
}
