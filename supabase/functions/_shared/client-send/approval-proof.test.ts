import { assertEquals } from "jsr:@std/assert@1";
import {
  APPROVED_SEND_WINDOW_MS,
  approvedSendRefusal,
} from "./approval-proof.ts";
import { authorizeClientSend } from "./authorize.ts";
import {
  CLIENT,
  guardDb,
  OTHER_TENANT,
  resolved,
  TENANT,
} from "./fake-guard-db.ts";
import type { ClientSendRequest } from "./types.ts";

const APPROVAL = "55555555-5555-4555-8555-555555555555";
const GROUP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_GROUP = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const NOW = Date.parse("2026-12-13T12:00:00.000Z");

/** An approved send_message row of the queue. */
const approval = (fields: Record<string, unknown> = {}) => ({
  id: APPROVAL,
  tenant_id: TENANT,
  action_type: "agent_direct_tool",
  tool_name: "send_message",
  status: "executed",
  executed_at: new Date(NOW - 60_000).toISOString(),
  tool_input: {
    contact_type: "group",
    contact_id: GROUP,
    message_text: "שלום",
  },
  ...fields,
});

/** An approved_send from David's line into GROUP. */
const request = (
  fields: Partial<ClientSendRequest> = {},
): ClientSendRequest => ({
  functionName: "send-green-api-message",
  tenantId: TENANT,
  channel: "whatsapp",
  address: "120363433979922164@g.us",
  groupId: GROUP,
  origin: "system",
  sendKind: "approved_send",
  sendRef: APPROVAL,
  subjectClientId: null,
  ...fields,
});

const refusal = (rows: Array<Record<string, unknown>>, req = request()) =>
  approvedSendRefusal(
    guardDb({ tables: { agent_approval_queue: rows } }).db,
    req,
    () => NOW,
  );

Deno.test("approvedSendRefusal", async (t) => {
  await t.step("passes an approval of this group that just ran", async () => {
    assertEquals(await refusal([approval()]), null);
    assertEquals(
      await refusal([
        approval({
          status: "executing",
          executed_at: null,
          approved_at: new Date(NOW - 60_000).toISOString(),
        }),
      ]),
      null,
    );
  });

  await t.step("needs a queue row id as proof", async () => {
    assertEquals(
      await refusal([approval()], request({ sendRef: null })),
      "proof_missing",
    );
    assertEquals(
      await refusal([approval()], request({ sendRef: "claude_send_as:1" })),
      "proof_missing",
    );
  });

  await t.step(
    "refuses a row that is not an approved send_message",
    async () => {
      for (const fields of [
        { status: "pending" },
        { status: "rejected" },
        { tool_name: "delete_lead" },
        { action_type: "agent_action" },
        { tenant_id: OTHER_TENANT },
      ]) {
        assertEquals(await refusal([approval(fields)]), "proof_invalid");
      }
    },
  );

  await t.step(
    "refuses an approval with no time to start the window",
    async () => {
      assertEquals(
        await refusal([approval({ status: "executing", executed_at: null })]),
        "proof_invalid",
      );
      const old = new Date(NOW - APPROVED_SEND_WINDOW_MS - 1000).toISOString();
      assertEquals(
        await refusal([
          approval({
            status: "executing",
            executed_at: null,
            approved_at: old,
          }),
        ]),
        "proof_invalid",
      );
    },
  );

  await t.step("refuses an approval that ran too long ago", async () => {
    const old = new Date(NOW - APPROVED_SEND_WINDOW_MS - 1000).toISOString();
    assertEquals(
      await refusal([approval({ executed_at: old })]),
      "proof_invalid",
    );
  });

  await t.step("refuses another group or a non-group approval", async () => {
    assertEquals(
      await refusal([approval()], request({ groupId: OTHER_GROUP })),
      "subject_mismatch",
    );
    assertEquals(
      await refusal([approval()], request({ groupId: null })),
      "subject_mismatch",
    );
    assertEquals(
      await refusal([
        approval({ tool_input: { contact_type: "client", contact_id: GROUP } }),
      ]),
      "subject_mismatch",
    );
  });
});

Deno.test(
  "the guard lets an approved send reach a client group, not a chat send",
  async () => {
    const decide = async (req: ClientSendRequest) => {
      const { db } = guardDb({
        recipient: resolved("client_group", [CLIENT], { group_id: GROUP }),
        tables: {
          agent_approval_queue: [
            approval({
              executed_at: new Date(Date.now() - 60_000).toISOString(),
            }),
          ],
        },
      });
      const decision = await authorizeClientSend(db, req);
      return decision.allowed ? "allowed" : decision.reason;
    };
    assertEquals(await decide(request()), "allowed");
    assertEquals(
      await decide(request({ sendKind: "chat", sendRef: "claude_send_as:1" })),
      "person_only_kind",
    );
    assertEquals(
      await decide(request({ groupId: OTHER_GROUP })),
      "subject_mismatch",
    );
  },
);
