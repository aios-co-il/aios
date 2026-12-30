import { assertEquals } from "jsr:@std/assert@1";
import {
  guardDb,
  OTHER_TENANT,
  TENANT,
} from "../_shared/client-send/fake-guard-db.ts";
import { provingApproval } from "./approval-stamp.ts";

const APPROVAL = "55555555-5555-4555-8555-555555555555";
const GROUP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

/** An approved send_message row of the queue. */
const approval = (fields: Record<string, unknown> = {}) => ({
  id: APPROVAL,
  tenant_id: TENANT,
  action_type: "agent_direct_tool",
  tool_name: "send_message",
  status: "executing",
  tool_input: {
    contact_type: "group",
    contact_id: GROUP,
    message_text: "שלום קרן",
  },
  ...fields,
});

const send = (fields: Record<string, unknown> = {}) => ({
  tenant_id: TENANT,
  content: " שלום קרן\n",
  requested_by: `approval:${APPROVAL}`,
  ...fields,
});

const prove = (
  rows: Array<Record<string, unknown>>,
  queued = send(),
  groupId: string | null = GROUP,
) =>
  provingApproval(
    guardDb({ tables: { agent_approval_queue: rows } }).db,
    queued,
    groupId,
  );

Deno.test("provingApproval", async (t) => {
  await t.step("names the approval of this text for this group", async () => {
    assertEquals(await prove([approval()]), APPROVAL);
    assertEquals(
      await prove([
        approval({
          tool_input: {
            contact_type: "group",
            contact_id: ` ${GROUP} `,
            message_text: "שלום קרן",
          },
        }),
      ]),
      APPROVAL,
    );
  });

  await t.step("gives none without an approval stamp or a group", async () => {
    assertEquals(
      await prove([approval()], send({ requested_by: "aios-mcp" })),
      null,
    );
    assertEquals(await prove([approval()], send({ requested_by: null })), null);
    assertEquals(
      await prove([approval()], send({ requested_by: "approval:x" })),
      null,
    );
    assertEquals(await prove([approval()], send(), null), null);
  });

  await t.step("gives none when the text or the group differs", async () => {
    assertEquals(
      await prove([approval()], send({ content: "טקסט אחר" })),
      null,
    );
    assertEquals(
      await prove([approval()], send(), "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"),
      null,
    );
  });

  await t.step("compares the files by upload, whatever the link", async () => {
    const upload = `agent-uploads/${TENANT}/${APPROVAL}/a.png`;
    const base = "https://p.supabase.co/storage/v1/object";
    const files = [`${base}/carmen-media/${upload}`];
    function approved(list: Array<string>) {
      return approval({
        tool_input: { ...approval().tool_input, files: list },
      });
    }
    const signed = `${base}/sign/carmen-media/${upload}?token=t`;
    assertEquals(await prove([approved([signed])], send({ files })), APPROVAL);
    assertEquals(await prove([approval()], send({ files })), null);
    assertEquals(await prove([approved([signed])]), null);
    const other = signed.replace("a.png", "b.png");
    assertEquals(await prove([approved([other])], send({ files })), null);
  });

  await t.step(
    "gives none for a row that is not an approved send_message",
    async () => {
      for (const fields of [
        { status: "pending" },
        { tenant_id: OTHER_TENANT },
        { tool_name: "send_whatsapp_to_staff" },
      ]) {
        assertEquals(await prove([approval(fields)]), null);
      }
    },
  );
});
