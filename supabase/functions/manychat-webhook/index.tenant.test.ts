// The webhook acts only for one tenant's ManyChat line, only when signed, and
// tells the caller nothing internal.
import { assertEquals } from "jsr:@std/assert@1";

import {
  CLIENT,
  event,
  LEAD,
  OTHER_TENANT,
  send,
  TENANT,
} from "./recorded.test-fixture.ts";
import {
  type Call,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

/** Rows of `table` that belong to `owner`, answered only within its tenant. */
function rowsOf(table: "clients" | "leads", owner: string) {
  const row =
    table === "clients"
      ? { id: CLIENT, tenant_id: owner, name: "לקוח", phone: "0501234567" }
      : {
          id: LEAD,
          tenant_id: owner,
          company_name: "ליד",
          phone: "0501234567",
        };
  return rest("GET", table, (call: Call) =>
    !call.url.includes("tenant_id=eq.") ||
    call.url.includes(`tenant_id=eq.${owner}`)
      ? [row]
      : [],
  );
}

/** Whether the run wrote anything (a link or a chat row). */
function wrote(calls: Array<Call>): boolean {
  return calls.some((call) => call.method !== "GET");
}

Deno.test(
  "manychat-webhook refuses every request without the secret",
  async () => {
    const run = await send([rowsOf("clients", TENANT)], {
      secret: null,
      signature: null,
    });
    assertEquals(run.status, 403);
    assertEquals(run.calls, []);
  },
);

Deno.test("manychat-webhook refuses a URL that names no line", async () => {
  const run = await send([rowsOf("clients", TENANT)], { query: "" });
  assertEquals(run.status, 404);
  assertEquals(wrote(run.calls), false);
});

Deno.test(
  "manychat-webhook refuses a line that is not an active ManyChat line",
  async () => {
    const run = await send(
      [rest("GET", "tenant_integrations", []), rowsOf("clients", TENANT)],
      {},
    );
    assertEquals(run.status, 404);
    assertEquals(wrote(run.calls), false);
  },
);

Deno.test(
  "manychat-webhook ignores a known subscriber of another tenant",
  async () => {
    const run = await send([rowsOf("clients", OTHER_TENANT)], {
      body: event({ subscriber: { id: "sub-1" } }),
    });
    assertEquals(run.body, {
      error: "Contact not found",
      received: true,
      note: "Make sure the contact exists with a matching phone number",
    });
    assertEquals(wrote(run.calls), false);
  },
);

Deno.test(
  "manychat-webhook links no client or lead of another tenant",
  async () => {
    const run = await send([
      rowsOf("clients", OTHER_TENANT),
      rowsOf("leads", OTHER_TENANT),
    ]);
    assertEquals(run.status, 200);
    assertEquals(wrote(run.calls), false);
  },
);

Deno.test(
  "manychat-webhook links and saves within the line's tenant",
  async () => {
    const run = await send([rowsOf("leads", TENANT)]);
    const patch = run.calls.find((call) => call.method === "PATCH");
    assertEquals(patch?.url.includes(`tenant_id=eq.${TENANT}`), true);
  },
);

Deno.test("manychat-webhook errors carry no internal details", async () => {
  const bad = await send([], { body: "not json" });
  assertEquals(bad.body, { error: "Invalid JSON" });
  const failed = await send([
    rest("POST", "chat_messages", new Status(500, { message: "db secret" })),
    rowsOf("clients", TENANT),
  ]);
  assertEquals(failed.body, { error: "Failed to save message" });
});
