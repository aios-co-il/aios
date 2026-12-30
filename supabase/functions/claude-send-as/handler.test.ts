import { assertEquals } from "jsr:@std/assert@1";

import { createClaudeSendAsHandler } from "./handler.ts";
import type { CallFunction } from "./send.ts";

const LOG_ID = "11111111-1111-4111-8111-111111111111";

type Row = Record<string, unknown>;

/** A tiny stand-in for the service client: the tables the handler reads and the updates it makes. */
function fakeDb(tables: Record<string, Array<Row>>) {
  const updates: Array<{ table: string; values: Row; filters: Row }> = [];
  const from = (table: string) => {
    const filters: Row = {};
    let values: Row | null = null;
    const rows = () =>
      (tables[table] ?? []).filter((row) =>
        Object.entries(filters).every(([key, value]) => row[key] === value),
      );
    const builder = {
      select: () => builder,
      update: (next: Row) => {
        values = next;
        return builder;
      },
      eq: (key: string, value: unknown) => {
        filters[key] = value;
        return builder;
      },
      limit: () => builder,
      maybeSingle: () => {
        const found = rows()[0] ?? null;
        if (values && found) {
          updates.push({ table, values, filters: { ...filters } });
          Object.assign(found, values);
        }
        return Promise.resolve({ data: found, error: null });
      },
      then: (resolve: (value: { error: null }) => void) => {
        if (values) {
          updates.push({ table, values, filters: { ...filters } });
          rows().forEach((row) => Object.assign(row, values));
        }
        resolve({ error: null });
      },
    };
    return builder;
  };
  const storage = {
    from: (bucket: string) => ({
      createSignedUrl: (path: string) =>
        Promise.resolve({
          data: { signedUrl: `https://files.test/${bucket}/${path}?token=t` },
          error: null,
        }),
    }),
  };
  return { db: { from, storage } as never, updates };
}

function tables(): Record<string, Array<Row>> {
  return {
    claude_send_as_log: [
      {
        id: LOG_ID,
        tenant_id: "tenant-1",
        sender_key: "david",
        integration_id: "line-1",
        chat_id: "972501234567",
        content: "שלום",
        files: [],
        status: "queued",
      },
    ],
    tenant_integrations: [
      {
        id: "line-1",
        tenant_id: "tenant-1",
        integration_type: "manus_wa",
        is_active: true,
      },
    ],
    claude_send_as_lines: [
      {
        sender_key: "david",
        tenant_id: "tenant-1",
        sender_user_id: "david-user",
      },
    ],
    whatsapp_groups: [],
  };
}

function request(
  body: unknown,
  authorization = "Bearer shared-secret",
): Request {
  return new Request("https://example.test/claude-send-as", {
    method: "POST",
    headers: { authorization, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const quiet = { error: () => {}, warn: () => {} };

Deno.test("claude-send-as handler", async (t) => {
  await t.step("sends a queued row once and records it as sent", async () => {
    const data = tables();
    const { db } = fakeDb(data);
    const calls: Array<string> = [];
    const callFunction: CallFunction = (name) => {
      calls.push(name);
      return Promise.resolve({
        status: 200,
        body: { success: true, messageId: "m1" },
      });
    };
    const handle = createClaudeSendAsHandler({
      serviceRoleKey: "service",
      bearerSecret: "shared-secret",
      db,
      callFunction,
      logger: quiet,
    });

    const first = await handle(request({ log_id: LOG_ID }));
    const second = await handle(request({ log_id: LOG_ID }));

    assertEquals(first.status, 200);
    assertEquals(second.status, 409);
    assertEquals(calls, ["send-manus-wa-message"]);
    assertEquals(data.claude_send_as_log[0].status, "sent");
    assertEquals(data.claude_send_as_log[0].provider_message_id, "m1");
  });

  await t.step("opens only the tenant's own uploads for the line", async () => {
    const data = tables();
    function upload(tenant: string): string {
      return `agent-uploads/${tenant}/${LOG_ID}/a.png`;
    }
    const base = "https://p.supabase.co/storage/v1/object/carmen-media";
    const foreign = `${base}/${upload("tenant-2")}`;
    data.claude_send_as_log[0].files = [
      `${base}/${upload("tenant-1")}`,
      foreign,
    ];
    const urls: Array<unknown> = [];
    const handle = createClaudeSendAsHandler({
      serviceRoleKey: "service",
      bearerSecret: "shared-secret",
      db: fakeDb(data).db,
      callFunction: (_name, body) => {
        urls.push(body.fileUrl);
        return Promise.resolve({ status: 200, body: { success: true } });
      },
      logger: quiet,
    });

    await handle(request({ log_id: LOG_ID }));

    assertEquals(urls, [
      undefined,
      `https://files.test/carmen-media/${upload("tenant-1")}?token=t`,
      foreign,
    ]);
  });

  await t.step("refuses a caller without the shared secret", async () => {
    const { db, updates } = fakeDb(tables());
    const handle = createClaudeSendAsHandler({
      serviceRoleKey: "service",
      bearerSecret: "shared-secret",
      db,
      callFunction: () => Promise.reject(new Error("must not send")),
      logger: quiet,
    });

    const res = await handle(request({ log_id: LOG_ID }, "Bearer wrong"));

    assertEquals(res.status, 401);
    assertEquals(updates.length, 0);
  });

  await t.step("records a failure when the line is not active", async () => {
    const data = tables();
    data.tenant_integrations[0].is_active = false;
    const { db } = fakeDb(data);
    const handle = createClaudeSendAsHandler({
      serviceRoleKey: "service",
      bearerSecret: "shared-secret",
      db,
      callFunction: () => Promise.reject(new Error("must not send")),
      logger: quiet,
    });

    await handle(request({ log_id: LOG_ID }));

    assertEquals(data.claude_send_as_log[0].status, "failed");
    assertEquals(data.claude_send_as_log[0].error, "the line is not active");
  });
});
