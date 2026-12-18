import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ChannelReplyValidationError } from "./errors.ts";
import { resolveIngestTargets } from "./resolve-targets.ts";

const CONV = "07b211ef-ba94-4c34-bf63-abb507dad926";
const SESS = "7e881b5b-1be0-456d-a5c7-94c90b69f189";
const TENANT = "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";
const OTHER_CONV = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

function mockSb(tables: {
  sessions?: Record<string, unknown>;
  conversations?: Record<string, string>;
}) {
  return {
    from(table: string) {
      const chain = {
        eq(_col: string, id: string) {
          return {
            maybeSingle: async () => {
              if (table === "agent_channel_sessions") {
                const row = tables.sessions?.[id];
                return { data: row ?? null, error: null };
              }
              if (table === "ai_conversations") {
                const tenant = tables.conversations?.[id];
                return {
                  data: tenant ? { tenant_id: tenant } : null,
                  error: null,
                };
              }
              return { data: null, error: null };
            },
          };
        },
        select() {
          return chain;
        },
      };
      return chain;
    },
  };
}

Deno.test(
  "resolveIngestTargets derives conversation from session",
  async () => {
    const sb = mockSb({
      sessions: {
        [SESS]: {
          id: SESS,
          conversation_id: CONV,
          tenant_id: TENANT,
          provider: "grok",
        },
      },
      conversations: { [CONV]: TENANT },
    });
    const out = await resolveIngestTargets(sb as any, {
      conversation_id: CONV,
      session_id: SESS,
      content: "hi",
    });
    assertEquals(out.conversationId, CONV);
    assertEquals(out.tenantId, TENANT);
    assertEquals(out.session?.id, SESS);
  },
);

Deno.test(
  "resolveIngestTargets rejects using session uuid as conversation_id",
  async () => {
    const sb = mockSb({
      sessions: {
        [SESS]: {
          id: SESS,
          conversation_id: CONV,
          tenant_id: TENANT,
          provider: "grok",
        },
      },
      conversations: { [CONV]: TENANT },
    });
    await assertRejects(
      () =>
        resolveIngestTargets(sb as any, {
          conversation_id: SESS,
          session_id: SESS,
          content: "hi",
        }),
      ChannelReplyValidationError,
      "look swapped",
    );
  },
);

Deno.test(
  "resolveIngestTargets rejects missing conversation when tenant is hinted",
  async () => {
    const sb = mockSb({
      conversations: {},
    });
    await assertRejects(
      () =>
        resolveIngestTargets(sb as any, {
          conversation_id: OTHER_CONV,
          tenant_id: TENANT,
          content: "hi",
        }),
      ChannelReplyValidationError,
      "was not found",
    );
  },
);

Deno.test("resolveIngestTargets rejects tenant mismatch", async () => {
  const sb = mockSb({
    sessions: {
      [SESS]: {
        id: SESS,
        conversation_id: CONV,
        tenant_id: TENANT,
        provider: "grok",
      },
    },
    conversations: { [CONV]: TENANT },
  });
  await assertRejects(
    () =>
      resolveIngestTargets(sb as any, {
        conversation_id: CONV,
        session_id: SESS,
        tenant_id: "00000000-0000-0000-0000-000000000001",
        content: "hi",
      }),
    ChannelReplyValidationError,
    "tenant_id does not match",
  );
});
