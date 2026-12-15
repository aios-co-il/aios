import { assertEquals } from "jsr:@std/assert@1";
import { authorizeClientSend } from "./authorize.ts";
import {
  CLIENT,
  guardDb,
  OTHER_TENANT,
  resolved,
  TENANT,
} from "./fake-guard-db.ts";
import {
  OWNER_SEND_WINDOW_MS,
  ownerSendRefusal,
  sendAsChatId,
} from "./send-as-proof.ts";
import type { ClientSendRequest } from "./types.ts";

const LOG = "66666666-6666-4666-8666-666666666666";
const GROUP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CHAT = "120363433979922164@g.us";
const NOW = Date.parse("2026-12-13T12:00:00.000Z");

/** A claude_send_as_log row going out now. */
function logRow(fields: Record<string, unknown> = {}) {
  return {
    id: LOG,
    tenant_id: TENANT,
    status: "sending",
    chat_id: CHAT,
    created_at: new Date(NOW - 30_000).toISOString(),
    ...fields,
  };
}

/** An owner_send from David's line into GROUP. */
function request(fields: Partial<ClientSendRequest> = {}): ClientSendRequest {
  return {
    functionName: "send-manus-wa-message",
    tenantId: TENANT,
    channel: "whatsapp",
    address: CHAT,
    groupId: GROUP,
    origin: "system",
    sendKind: "owner_send",
    sendRef: `claude_send_as:${LOG}`,
    subjectClientId: null,
    ...fields,
  };
}

function refusal(rows: Array<Record<string, unknown>>, req = request()) {
  return ownerSendRefusal(
    guardDb({ tables: { claude_send_as_log: rows } }).db,
    req,
    () => NOW,
  );
}

Deno.test("ownerSendRefusal", async (t) => {
  await t.step("passes the log row of this chat going out now", async () => {
    assertEquals(await refusal([logRow()]), null);
  });

  await t.step("needs a send-as log id as proof", async () => {
    for (const sendRef of [null, LOG, "claude_send_as:x", "approval:1"]) {
      assertEquals(
        await refusal([logRow()], request({ sendRef })),
        "proof_missing",
      );
    }
  });

  await t.step(
    "refuses another tenant's row, or one not going out now",
    async () => {
      for (const fields of [
        { tenant_id: OTHER_TENANT },
        { status: "queued" },
        { status: "sent" },
        { status: "failed" },
        {
          created_at: new Date(NOW - OWNER_SEND_WINDOW_MS - 1000).toISOString(),
        },
        { created_at: null },
      ]) {
        assertEquals(await refusal([logRow(fields)]), "proof_invalid");
      }
    },
  );

  await t.step("refuses a row queued for another chat", async () => {
    assertEquals(
      await refusal([logRow({ chat_id: "120363000000000000@g.us" })]),
      "subject_mismatch",
    );
  });

  await t.step("matches a phone the way the log stores it", async () => {
    assertEquals(
      await refusal(
        [logRow({ chat_id: "972501234567" })],
        request({ address: "050-123-4567", groupId: null }),
      ),
      null,
    );
  });
});

Deno.test("sendAsChatId follows public.claude_send_as_chat_id", () => {
  assertEquals(sendAsChatId(" 120363433979922164@G.US "), CHAT);
  assertEquals(sendAsChatId("0501234567"), "972501234567");
  assertEquals(sendAsChatId("+972 50-123-4567"), "972501234567");
  assertEquals(sendAsChatId(""), null);
});

Deno.test(
  "the guard lets an owner's own send reach a client group, not a bare chat send",
  async () => {
    async function decide(req: ClientSendRequest) {
      const { db } = guardDb({
        recipient: resolved("client_group", [CLIENT], { group_id: GROUP }),
        tables: {
          claude_send_as_log: [
            logRow({ created_at: new Date(Date.now() - 30_000).toISOString() }),
          ],
        },
      });
      const decision = await authorizeClientSend(db, req);
      return decision.allowed ? "allowed" : decision.reason;
    }
    assertEquals(await decide(request()), "allowed");
    assertEquals(
      await decide(request({ sendKind: "chat" })),
      "person_only_kind",
    );
    assertEquals(await decide(request({ sendRef: null })), "proof_missing");
  },
);
