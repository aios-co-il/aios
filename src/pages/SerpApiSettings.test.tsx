import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { supabase } from "@/integrations/supabase/client";
import SerpApiSettings from "./SerpApiSettings";

const seen = vi.hoisted(() => ({
  toasts: [] as Array<string>,
  calls: [] as Array<{ url: string; auth: string | null; body: unknown }>,
  replies: {} as Record<string, { status: number; body: unknown }>,
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (text: string) => seen.toasts.push(`success:${text}`),
    error: (text: string) => seen.toasts.push(`error:${text}`),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));

beforeEach(() => {
  seen.toasts = [];
  seen.calls = [];
  seen.replies = {
    status: { status: 200, body: { connected: false } },
    connect: { status: 200, body: { balance: 12 } },
  };
  vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
    data: { session: { access_token: "jwt-1" } },
  } as never);
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const action = new URL(url).searchParams.get("action") ?? "";
    const headers = new Headers(init?.headers);
    seen.calls.push({
      url,
      auth: headers.get("Authorization"),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const reply = seen.replies[action] ?? { status: 500, body: {} };
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  });
});

/** Render the real page. */
function renderPage() {
  render(withTestQuery(<SerpApiSettings />));
}

/** The serpapi-auth actions called, in order. */
function actions() {
  return seen.calls.map((call) => new URL(call.url).searchParams.get("action"));
}

describe("SerpApiSettings", () => {
  it("connects with the typed credentials", async () => {
    renderPage();
    const email = await screen.findByLabelText(/אימייל DataForSEO/);
    expect(screen.getByRole("button", { name: "חבר" })).toBeDisabled();
    fireEvent.change(email, { target: { value: "a@b.test" } });
    fireEvent.change(screen.getByLabelText(/סיסמת API/), {
      target: { value: "pw" },
    });
    fireEvent.click(screen.getByRole("button", { name: "חבר" }));
    await waitFor(() =>
      expect(seen.toasts).toEqual([
        "success:DataForSEO מחובר בהצלחה! יתרה: $12",
      ]),
    );
    expect(seen.calls[0].url).toMatch(
      /\/functions\/v1\/serpapi-auth\?action=status$/,
    );
    expect(seen.calls[0].auth).toBe("Bearer jwt-1");
    // `enabled: status?.connected` is undefined while status loads, so the account read runs too.
    expect(actions()).toEqual(["status", "account", "connect"]);
    expect(seen.calls[2].body).toEqual({ email: "a@b.test", password: "pw" });
    expect(email).toHaveValue("");
  });

  it("shows a failed connect's error", async () => {
    seen.replies.connect = { status: 400, body: { error: "bad login" } };
    renderPage();
    fireEvent.change(await screen.findByLabelText(/אימייל DataForSEO/), {
      target: { value: "a@b.test" },
    });
    fireEvent.change(screen.getByLabelText(/סיסמת API/), {
      target: { value: "pw" },
    });
    fireEvent.click(screen.getByRole("button", { name: "חבר" }));
    await waitFor(() => expect(seen.toasts).toEqual(["error:bad login"]));
  });

  it("shows the connected account, refreshes and disconnects", async () => {
    seen.replies.status = { status: 200, body: { connected: true } };
    seen.replies.account = {
      status: 200,
      body: {
        login: "acct",
        balance: 3.456,
        currency: "USD",
        provider: "serpapi",
        plan: "Pro",
        this_month_searches: 5,
        searches_per_month: 100,
      },
    };
    seen.replies.disconnect = { status: 200, body: {} };
    renderPage();
    expect(await screen.findByText("acct")).toBeInTheDocument();
    expect(screen.getByText("3.46 USD")).toBeInTheDocument();
    expect(screen.getByText("Pro")).toBeInTheDocument();
    expect(screen.getByText("5 / 100")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "רענן" }));
    await waitFor(() =>
      expect(actions()).toEqual(["status", "account", "account"]),
    );
    fireEvent.click(screen.getByRole("button", { name: "נתק" }));
    await waitFor(() =>
      expect(seen.toasts).toEqual(["success:DataForSEO נותק"]),
    );
    expect(actions()).toEqual(["status", "account", "account", "disconnect"]);
  });
});
