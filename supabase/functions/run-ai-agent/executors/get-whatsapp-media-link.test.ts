import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";

import type { ToolExecutionContext } from "../tool-context.ts";
import type { Row } from "../chat-scope/fake-db-filter.ts";
import { executeGetWhatsappMediaLink } from "./get-whatsapp-media-link.ts";
import {
  CA,
  CB,
  DANA,
  DAVID,
  ORG_LINE,
  T,
  T2,
  base,
  role,
  world,
} from "../chat-scope/test-fixtures.ts";

const ON_CLIENT_A = "e0000000-0000-4000-8000-00000000000a";
const ON_CLIENT_B = "e0000000-0000-4000-8000-00000000000b";
const OTHER_TENANT = "e0000000-0000-4000-8000-00000000000c";
const LINK = "https://api.aios.co.il/functions/v1/wa-media?tenant=t&t=x";

/** A picture message on the org's Green line. */
function picture(id: string, tenant: string, client: string): Row {
  return {
    id,
    tenant_id: tenant,
    client_id: client,
    lead_id: null,
    group_id: null,
    provider: "green_api",
    connection_user_id: ORG_LINE,
    sender_phone: "972500000001",
  };
}

/** Asks for a link as this user, over a tenant with three picture messages. */
async function linkAs(
  userId: string,
  messageId: string,
  validMinutes?: number,
) {
  const { db, rpcCalls } = world(
    {
      user_roles: [role(DAVID, "owner"), role(DANA, "campaigner")],
      chat_messages: [
        picture(ON_CLIENT_A, T, CA),
        picture(ON_CLIENT_B, T, CB),
        picture(OTHER_TENANT, T2, CA),
      ],
    },
    {
      chat_allowed_connection_user_ids: () => [ORG_LINE],
      wa_media_link: () => LINK,
    },
  );
  const context = {
    supabase: db,
    accessibleTenantIds: [T],
  } as unknown as ToolExecutionContext;
  const chatRead = {
    supabase: db,
    scopeInput: { ...base, userId, callerCampaignerId: null },
  };
  const result = await executeGetWhatsappMediaLink(
    { message_id: messageId, valid_minutes: validMinutes },
    context,
    chatRead,
  );
  return {
    result,
    linkCalls: rpcCalls.filter((c) => c.fn === "wa_media_link"),
  };
}

Deno.test("get_whatsapp_media_link", async (t) => {
  await t.step(
    "the owner gets a link for a message of the tenant, valid an hour by default",
    async () => {
      const { result, linkCalls } = await linkAs(DAVID, ON_CLIENT_A);

      assertEquals(result, {
        url: LINK,
        valid_minutes: 60,
        note: "הקישור פותח את הקובץ המקורי. אם אין בהודעה מדיה הוא יחזיר שגיאה.",
      });
      assertEquals(linkCalls[0].args, {
        p_tenant_id: T,
        p_message_id: ON_CLIENT_A,
        p_valid_minutes: 60,
      });
    },
  );

  await t.step(
    "a campaigner gets no link for a client outside their scope",
    async () => {
      const visible = await linkAs(DANA, ON_CLIENT_A, 5000);
      const hidden = await linkAs(DANA, ON_CLIENT_B);

      assertStrictEquals(visible.linkCalls[0].args.p_valid_minutes, 1440);
      assertStrictEquals(hidden.linkCalls.length, 0);
      assertEquals(Object.keys(hidden.result), ["error"]);
    },
  );

  await t.step(
    "a message of another tenant, or a made-up id, gets no link",
    async () => {
      const other = await linkAs(DAVID, OTHER_TENANT);
      const invalid = await linkAs(DAVID, "not-a-uuid");

      assertStrictEquals(other.linkCalls.length, 0);
      assertEquals(Object.keys(other.result), ["error"]);
      assertStrictEquals(invalid.linkCalls.length, 0);
      assertEquals(Object.keys(invalid.result), ["error"]);
    },
  );
});
