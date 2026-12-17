import { assertEquals } from "jsr:@std/assert@1";
import {
  CHANNEL_REPLY_NOT_FOUND_MESSAGE,
  ChannelReplyValidationError,
} from "./errors.ts";
import { resolveIngestTargets } from "./resolve-targets.ts";

const CONV = "07b211ef-ba94-4c34-bf63-abb507dad926";
const SESS = "7e881b5b-1be0-456d-a5c7-94c90b69f189";
const TENANT = "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";
const OTHER_CONV = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const OTHER_TENANT = "00000000-0000-0000-0000-000000000001";
const MISSING_SESS = "11111111-2222-3333-4444-555555555555";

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

async function expectNeutral404(fn: () => Promise<unknown>) {
  try {
    await fn();
    throw new Error("expected rejection");
  } catch (e) {
    if (!(e instanceof ChannelReplyValidationError)) {
      throw e;
    }
    assertEquals(e.httpStatus, 404);
    assertEquals(e.message, CHANNEL_REPLY_NOT_FOUND_MESSAGE);
  }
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

Deno.test("neutral 404 for swapped session and conversation ids", async () => {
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
  await expectNeutral404(() =>
    resolveIngestTargets(sb as any, {
      conversation_id: SESS,
      session_id: SESS,
      content: "hi",
    }),
  );
});

Deno.test("neutral 404 for missing or foreign conversation", async () => {
  const sb = mockSb({ conversations: { [CONV]: TENANT } });
  await expectNeutral404(() =>
    resolveIngestTargets(sb as any, {
      conversation_id: OTHER_CONV,
      tenant_id: TENANT,
      content: "hi",
    }),
  );
  await expectNeutral404(() =>
    resolveIngestTargets(sb as any, {
      conversation_id: CONV,
      tenant_id: OTHER_TENANT,
      content: "hi",
    }),
  );
});

Deno.test("neutral 404 for missing or foreign session", async () => {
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
  await expectNeutral404(() =>
    resolveIngestTargets(sb as any, {
      conversation_id: CONV,
      session_id: MISSING_SESS,
      content: "hi",
    }),
  );
  await expectNeutral404(() =>
    resolveIngestTargets(sb as any, {
      conversation_id: CONV,
      session_id: SESS,
      tenant_id: OTHER_TENANT,
      content: "hi",
    }),
  );
});
