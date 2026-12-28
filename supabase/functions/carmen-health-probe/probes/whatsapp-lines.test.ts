import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import type { CheckRow } from "../check-row.ts";
import { alertOnLineChange } from "./whatsapp-line-alert.ts";
import { lineState, probeWhatsAppLines } from "./whatsapp-lines.ts";

const NOON = new Date("2026-12-28T10:00:00Z");
const NIGHT = new Date("2026-12-28T22:00:00Z");
const LINE = {
  id: "line-1",
  tenant_id: "org-1",
  api_key: "k",
  settings: { instance_id: "i1" },
  display_name: "קו המשרד",
};

/** The stored tables a run reads, recording the alerts logged, sent and released. */
function world(
  stored: {
    lines?: Array<unknown>;
    lastAlert?: string;
    downBefore?: boolean;
    notifyError?: string;
  } = {},
) {
  const logged: Array<Record<string, unknown>> = [];
  const sent: Array<string> = [];
  const filters: Array<string> = [];
  let released = 0;
  const answers: Record<string, unknown> = {
    tenant_integrations: stored.lines ?? [],
    integration_alerts_log: stored.lastAlert
      ? { alert_type: stored.lastAlert }
      : null,
    service_health_checks: stored.downBefore ? { id: "c1" } : null,
    tenants: { name: "ארגון" },
  };
  function from(table: string) {
    const reply = { data: answers[table], error: null };
    const query: Record<string, unknown> = {
      insert: (row: Record<string, unknown>) => {
        logged.push(row);
        reply.data = { id: "a1" };
        return query;
      },
      delete: () => {
        released++;
        return query;
      },
      eq: (column: string, value: unknown) => {
        filters.push(`${table}.${column}=${value}`);
        return query;
      },
      then: (done: (value: unknown) => unknown) =>
        Promise.resolve(reply).then(done),
    };
    for (const step of [
      "select",
      "order",
      "gte",
      "limit",
      "single",
      "maybeSingle",
    ]) {
      query[step] = () => query;
    }
    return query;
  }
  function rpc(_name: string, args: { p_message: string }) {
    sent.push(args.p_message);
    const error = stored.notifyError ? { message: stored.notifyError } : null;
    return Promise.resolve({ error });
  }
  return {
    db: { from, rpc } as never,
    logged,
    sent,
    filters,
    released: () => released,
  };
}

/** The line's row as checkLine builds it from this gateway body. */
function row(status: string): CheckRow {
  const state = lineState(
    LINE.id,
    JSON.stringify({ status, phoneNumber: "1" }),
  );
  return {
    tenant_id: LINE.tenant_id,
    service: "whatsapp",
    latency_ms: 1,
    ...(state as Pick<CheckRow, "status" | "detail">),
  };
}

/** Runs `fn` with every gateway call answered by this body. */
async function withGateway(body: unknown, fn: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = () =>
    Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  try {
    await fn();
  } finally {
    globalThis.fetch = original;
  }
}

describe("lineState", () => {
  const cases: Array<[string, unknown, string | null]> = [
    ["a connected line is ok", { status: "CONNECTED", phoneNumber: "1" }, "ok"],
    [
      "a logged-out line is down",
      { status: "DISCONNECTED", phoneNumber: "1" },
      "down",
    ],
    [
      "a known line showing a QR is down",
      { status: "QR_READY", phoneNumber: "1" },
      "down",
    ],
    [
      "a reconnecting line only warns",
      { status: "RECONNECTING", phoneNumber: "1" },
      "warn",
    ],
    [
      "a line that never connected has no row",
      { status: "DISCONNECTED", phoneNumber: null },
      null,
    ],
    ["a reply without a status warns", { ok: 1 }, "warn"],
    ["a reply that is not an object warns", null, "warn"],
  ];
  for (const [name, body, expected] of cases) {
    it(name, () => {
      const state = lineState("line-1", JSON.stringify(body));
      assertEquals(state?.status ?? null, expected);
    });
  }

  it("warns on a reply that is not JSON", () => {
    assertEquals(lineState("line-1", "<html>")?.status, "warn");
  });
});

describe("probeWhatsAppLines", () => {
  it("checks every line, also past the tenth", async () => {
    const lines = Array.from({ length: 12 }, (_, i) => ({
      ...LINE,
      id: `line-${i}`,
    }));
    const { db } = world({ lines });
    const rows: Array<CheckRow> = [];
    await withGateway({ status: "CONNECTED", phoneNumber: "1" }, () =>
      probeWhatsAppLines(db, rows, NOON),
    );
    assertEquals(
      rows.map((r) => r.status),
      Array(12).fill("ok"),
    );
  });

  it("stores a shared copy of a line as down, without a second alert", async () => {
    const lines = [{ ...LINE, shared_from_integration_id: "line-0" }];
    const { db, sent } = world({ lines, downBefore: true });
    const rows: Array<CheckRow> = [];
    await withGateway({ status: "DISCONNECTED", phoneNumber: "1" }, () =>
      probeWhatsAppLines(db, rows, NOON),
    );
    assertEquals(rows[0].status, "down");
    assertEquals(sent, []);
  });
});

describe("alertOnLineChange", () => {
  it("tells once that a line is logged out, naming the line and its org", async () => {
    const { db, logged, sent, filters } = world({ downBefore: true });
    await alertOnLineChange(db, LINE, row("DISCONNECTED"), NOON);
    assertEquals(logged[0].alert_type, "disconnected");
    assertEquals(logged[0].tenant_id, "org-1");
    assertStringIncludes(sent[0], "קו המשרד, ארגון");
    assertEquals(
      filters.includes("integration_alerts_log.tenant_id=org-1"),
      true,
    );
    assertEquals(
      filters.includes("service_health_checks.tenant_id=org-1"),
      true,
    );
  });

  it("tells once that it is back", async () => {
    const { db, logged, sent } = world({ lastAlert: "disconnected" });
    await alertOnLineChange(db, LINE, row("CONNECTED"), NOON);
    assertEquals(logged[0].alert_type, "reconnected");
    assertEquals(sent.length, 1);
  });

  it("alerts again on a new disconnection after it came back", async () => {
    const { db, sent } = world({ lastAlert: "reconnected", downBefore: true });
    await alertOnLineChange(db, LINE, row("DISCONNECTED"), NOON);
    assertEquals(sent.length, 1);
  });

  const unreachable: CheckRow = {
    ...row("DISCONNECTED"),
    detail: "connection refused",
  };
  const silent: Array<[string, Parameters<typeof world>[0], CheckRow, Date]> = [
    ["on the first run it is down", {}, row("DISCONNECTED"), NOON],
    [
      "while it stays down",
      { lastAlert: "disconnected", downBefore: true },
      row("DISCONNECTED"),
      NOON,
    ],
    ["at night", { downBefore: true }, row("DISCONNECTED"), NIGHT],
    ["for a line that was never down", {}, row("CONNECTED"), NOON],
    [
      "while it reconnects",
      { lastAlert: "disconnected" },
      row("RECONNECTING"),
      NOON,
    ],
    [
      "when the gateway is unreachable",
      { downBefore: true },
      unreachable,
      NOON,
    ],
  ];
  for (const [name, stored, check, now] of silent) {
    it(`stays silent ${name}`, async () => {
      const { db, logged, sent } = world(stored);
      await alertOnLineChange(db, LINE, check, now);
      assertEquals([logged.length, sent.length], [0, 0]);
    });
  }

  it("takes the log back when the message was refused, so the next run tries again", async () => {
    const { db, released } = world({
      downBefore: true,
      notifyError: "no secret",
    });
    await alertOnLineChange(db, LINE, row("DISCONNECTED"), NOON);
    assertEquals(released(), 1);
  });
});
