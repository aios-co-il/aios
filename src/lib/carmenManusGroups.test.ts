import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import {
  fetchCarmenManusGroupIds,
  fetchCarmenManusGroups,
  fetchManusGroupsSyncInfo,
  syncCarmenManusGroups,
  tenantHasManusWa,
} from "./carmenManusGroups";

type Reply = { status: number; body: unknown };

const state = vi.hoisted(() => ({
  calls: [] as Array<string>,
  reply: (() => ({ status: 200, body: [] })) as (path: string) => Reply,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: createClient<Database>("https://groups.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        const path = decodeURIComponent(url.pathname + url.search);
        const range = new Headers(init?.headers).get("Range") ?? "";
        state.calls.push(`${init?.method ?? "GET"} ${path} ${range}`.trim());
        if (init?.body) {
          state.calls.push(`  body ${String(init.body)}`);
        }
        const { status, body } = state.reply(path);
        return Response.json(body, { status });
      },
    },
  }),
}));

const TENANT = "t-1";

function group(i: number, blocked: boolean | null = null) {
  return {
    id: `g-${i}`,
    group_name: `Group ${i}`,
    group_chat_id: `${i}@g.us`,
    is_blocked: blocked,
  };
}

function syncRow(sync: Record<string, unknown>) {
  return { id: "i-1", user_id: "u-1", settings: { manus_groups_sync: sync } };
}

/** Run a call and record its result or error next to the requests. */
async function run(label: string, call: () => Promise<unknown>) {
  try {
    const out = await call();
    const value = out instanceof Set ? [...out] : out;
    state.calls.push(`${label} -> ${JSON.stringify(value)}`);
  } catch (err) {
    state.calls.push(`${label} threw ${(err as Error).message}`);
  }
}

beforeEach(() => {
  state.calls = [];
  state.reply = () => ({ status: 200, body: [] });
});

describe("carmenManusGroups", () => {
  it("reads the sync info of every active Manus line", async () => {
    state.reply = () => ({
      status: 200,
      body: [
        syncRow({ synced_at: "2026-12-01", count: 4, via: "old" }),
        syncRow({
          synced_at: "2026-12-05",
          group_chat_ids: ["1", "2"],
          groups: [{}, {}, {}],
          via: "gateway",
          warning: "partial",
        }),
        { settings: null },
      ],
    });
    await run("info", () => fetchManusGroupsSyncInfo(TENANT));
    state.reply = () => ({ status: 200, body: [] });
    await run("empty", () => fetchManusGroupsSyncInfo(TENANT));
    expect(state.calls).toMatchSnapshot();
  });

  it("lists synced groups by chat id in chunks, plus tagged rows", async () => {
    const chatIds = Array.from({ length: 205 }, (_, i) => `${i}@g.us`);
    state.reply = (path) => {
      if (path.includes("tenant_integrations")) {
        return {
          status: 200,
          body: [
            syncRow({
              synced_at: "2026-12-05",
              group_chat_ids: chatIds,
              groups: [{ groupChatId: "0@g.us", groupId: "x", name: "Zero" }],
            }),
          ],
        };
      }
      if (path.includes("manus_wa_sync")) {
        return { status: 200, body: [group(300), group(1)] };
      }
      return { status: 200, body: [group(1), group(2, true), group(204)] };
    };
    await run("groups", () => fetchCarmenManusGroups(TENANT));
    await run("ids", () => fetchCarmenManusGroupIds(TENANT));
    expect(state.calls).toMatchSnapshot();
  });

  it("pages through 1000-row results", async () => {
    let page = 0;
    state.reply = (path) => {
      if (path.includes("tenant_integrations")) {
        return {
          status: 200,
          body: [
            syncRow({ synced_at: "2026-12-05", group_chat_ids: ["1@g.us"] }),
          ],
        };
      }
      if (path.includes("manus_wa_sync")) {
        page += 1;
        const rows = Array.from({ length: page === 1 ? 1000 : 2 }, (_, i) =>
          group(page * 10000 + i),
        );
        return { status: 200, body: rows };
      }
      return { status: 200, body: [] };
    };
    await run(
      "paged",
      async () => (await fetchCarmenManusGroups(TENANT)).length,
    );
    expect(state.calls).toMatchSnapshot();
  });

  it("falls back to Manus message traffic before the first sync", async () => {
    state.reply = (path) => {
      if (path.includes("tenant_integrations")) {
        return { status: 200, body: [syncRow({})] };
      }
      if (path.includes("chat_messages")) {
        return {
          status: 200,
          body: [{ group_id: "g-1" }, { group_id: null }, { group_id: "g-2" }],
        };
      }
      return { status: 200, body: [group(1)] };
    };
    await run("traffic", () => fetchCarmenManusGroups(TENANT));
    state.reply = (path) => ({
      status: 200,
      body: path.includes("tenant_integrations") ? [syncRow({})] : [],
    });
    await run("no traffic", () => fetchCarmenManusGroups(TENANT));
    state.reply = () => ({ status: 200, body: [] });
    await run("no line", () => fetchCarmenManusGroups(TENANT));
    state.reply = () => ({ status: 500, body: { message: "db down" } });
    await run("error", () => fetchCarmenManusGroups(TENANT));
    expect(state.calls).toMatchSnapshot();
  });

  it("syncs through the first edge function that answers", async () => {
    const replies: Record<string, Reply> = {};
    state.reply = (path) => {
      const fn = path.split("/functions/v1/")[1] ?? "";
      return replies[fn] ?? { status: 200, body: { success: true, fn } };
    };
    await run("first", () => syncCarmenManusGroups(TENANT));
    replies["manus-wa-sync-groups"] = {
      status: 404,
      body: { error: "not found" },
    };
    await run("fallback", () => syncCarmenManusGroups(TENANT));
    replies["manus-wa-status"] = { status: 200, body: { success: false } };
    await run("refused", () => syncCarmenManusGroups(TENANT));
    replies["manus-wa-status"] = {
      status: 200,
      body: { success: false, message: "Function not reachable" },
    };
    replies["manage-manus-wa"] = { status: 500, body: { error: "boom" } };
    await run("all fail", () => syncCarmenManusGroups(TENANT));
    expect(state.calls).toMatchSnapshot();
  });

  it("checks whether the tenant has an active Manus line", async () => {
    state.reply = () => ({ status: 200, body: [{ id: "i-1" }] });
    await run("yes", () => tenantHasManusWa(TENANT));
    state.reply = () => ({ status: 200, body: [] });
    await run("no", () => tenantHasManusWa(TENANT));
    state.reply = () => ({ status: 401, body: { message: "denied" } });
    await run("error", () => tenantHasManusWa(TENANT));
    expect(state.calls).toMatchSnapshot();
  });
});
