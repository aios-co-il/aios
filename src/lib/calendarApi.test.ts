import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import {
  addCalendarEvent,
  checkCalendarConnection,
  deleteCalendarEvent,
  disconnectDirectGoogleCalendar,
  getCalendarEvents,
  getStoredCalendarProvider,
  initDirectGoogleAuth,
  startCalendarOAuth,
  syncTaskCalendarEvent,
  syncTasksToCalendar,
  updateCalendarEvent,
  type CalendarProvider,
} from "./calendarApi";

type Reply = { status: number; body: unknown };

const state = vi.hoisted(() => ({
  calls: [] as Array<string>,
  reply: (_fn: string, _body: unknown): Reply => ({ status: 200, body: {} }),
  onUnified: null as null | (() => void),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: createClient<Database>("https://calendar.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const fn = String(input).split("/functions/v1/")[1];
        const body: unknown = JSON.parse(String(init?.body ?? "null"));
        state.calls.push(`${fn} ${JSON.stringify(body)}`);
        const { status, body: out } = state.reply(fn, body);
        return Response.json(out, { status });
      },
    },
  }),
}));
vi.mock("@/lib/unifiedCalendarConnection", () => ({
  listenForUnifiedConnection: (cb: () => void) => {
    state.onUnified = cb;
    return () => state.calls.push("unified listener stopped");
  },
  openUnifiedCalendarConnection: async (opts: unknown) => {
    state.calls.push(`open unified ${JSON.stringify(opts)}`);
    state.onUnified?.();
  },
}));
vi.mock("./googleConnect", () => ({
  connectGoogleInPopup: async (url: string, fn: string) => {
    state.calls.push(`popup ${url} ${fn}`);
  },
}));

const PROVIDERS: Array<CalendarProvider | undefined> = [undefined, "unified"];
const EVENT = { summary: "פגישה", start: "2026-12-11T10:00:00Z" };

beforeEach(() => {
  state.calls = [];
  state.onUnified = null;
  state.reply = (fn) => ({
    status: 200,
    body:
      fn === "add-calendar-event" || fn === "unified-calendar-proxy"
        ? { eventId: "ev-1", connection_id: "conn-1", connected: true }
        : { connected: true, google_email: "a@b.test", authUrl: "https://g" },
  });
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllEnvs();
});

/** Run a call and record its result or error message next to the requests. */
async function run(label: string, call: () => Promise<unknown>) {
  try {
    state.calls.push(`${label} -> ${JSON.stringify(await call())}`);
  } catch (error) {
    state.calls.push(`${label} !! ${(error as Error).message}`);
  }
}

describe("calendarApi", () => {
  it("routes every event call to the provider's function", async () => {
    for (const provider of PROVIDERS) {
      const options = { tenantId: "t-1", connectionId: "c-1", provider };
      await run("get", () =>
        getCalendarEvents("a", "b", options, { target_user_id: "u-1" }),
      );
      await run("add", () =>
        addCalendarEvent(EVENT, options, { target_user_id: "u-1" }),
      );
      await run("update", () =>
        updateCalendarEvent({ eventId: "ev-1", summary: "x" }, options),
      );
      await run("delete", () => deleteCalendarEvent("ev-1", options));
      await run("check", () => checkCalendarConnection(options));
    }
    expect(state.calls).toMatchSnapshot();
  });

  it("reports setup, errors and disconnected calendars", async () => {
    state.reply = (fn) =>
      fn === "unified-calendar-proxy"
        ? { status: 200, body: { needsSetup: true } }
        : { status: 200, body: { connected: false } };
    const unified = { tenantId: "t-1", provider: "unified" as const };
    await run("get unified", () => getCalendarEvents("a", "b", unified));
    await run("check unified", () => checkCalendarConnection(unified));
    await run("check direct", () => checkCalendarConnection({ tenantId: "t" }));
    state.reply = () => ({ status: 500, body: { error: "down" } });
    await run("check direct down", () =>
      checkCalendarConnection({ tenantId: "t" }),
    );
    await run("add direct down", () =>
      addCalendarEvent(EVENT, { tenantId: "t" }),
    );
    expect(state.calls).toMatchSnapshot();
  });

  it("connects, disconnects and reads the stored provider", async () => {
    await run("stored default", async () => getStoredCalendarProvider());
    localStorage.setItem("calendar_provider_mode", "unified");
    await run("stored unified", async () => getStoredCalendarProvider());
    await run("oauth stored", () => startCalendarOAuth("t-1"));
    await run("oauth direct", () => startCalendarOAuth("t-1", "direct"));
    await run("init", () => initDirectGoogleAuth());
    await run("disconnect", () => disconnectDirectGoogleCalendar());
    await run("sync tasks", () => syncTasksToCalendar({ tenantId: "t-1" }));
    expect(state.calls).toMatchSnapshot();
  });

  it("mirrors a task's schedule into its calendar event", async () => {
    vi.stubEnv("TZ", "UTC");
    const base = { tenantId: "t-1", title: "משימה" };
    const cases = [
      { dueDate: null, dueTime: null },
      { dueDate: null, dueTime: null, existingEventId: "ev-9" },
      { dueDate: "2026-12-11", dueTime: null, existingEventId: "ev-9" },
      { dueDate: "2026-12-11", dueTime: "09:30" },
      { dueDate: "2026-12-11", dueTime: "09:30:15", durationMinutes: 90 },
      { dueDate: "2026-12-11", dueTime: "23:45", existingEventId: "ev-9" },
    ];
    for (const [i, c] of cases.entries()) {
      await run(`task ${i}`, () => syncTaskCalendarEvent({ ...base, ...c }));
    }
    state.reply = () => ({ status: 200, body: {} });
    await run("task no id", () =>
      syncTaskCalendarEvent({
        ...base,
        dueDate: "2026-12-11",
        dueTime: "08:00",
      }),
    );
    expect(state.calls).toMatchSnapshot();
  });
});
