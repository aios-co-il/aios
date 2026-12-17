import { assert, assertStrictEquals } from "jsr:@std/assert@1";
import { parseProjectTrigger } from "../project-routes/match.ts";
import type { ProjectRoute } from "../project-routes/route.ts";
import {
  isDefensiveFormattedAgentReply,
  isOwnPrivateEcho,
  shouldIgnoreSelfChatMirror,
} from "./private-echo.ts";

const LILO: ProjectRoute = {
  id: "r1",
  tenant_id: "t",
  owner_user_id: "o",
  trigger_word: "לילו",
  aliases: [],
  label: "לילו",
  description: null,
  cloud_session_id: null,
  allowed_phones: ["972521234567"],
  emoji: null,
  is_default: true,
  engine: "grok",
  grok_webhook_url: null,
  grok_webhook_auth: null,
  grok_webhook_signature_header: null,
};

const CTO: ProjectRoute = {
  ...LILO,
  id: "r2",
  trigger_word: "CTO",
  label: "CTO",
  is_default: false,
  engine: "claude",
};

const ECHO_LABELS = [
  "לילו:\nכן, דוד, לילו כאן",
  "CTO:\nבודק את זה עכשיו",
  "גרוק:\nהנה תשובה",
  "קלוד:\nמוכן",
  "קרסר:\nעל זה",
  "Grok Bot Direct:\nlegacy",
];

Deno.test(
  "agent reply echoes are dropped; a real owner line still routes",
  () => {
    for (const echo of ECHO_LABELS) {
      assert(
        shouldIgnoreSelfChatMirror(true, echo, true),
        `expected drop: ${echo.slice(0, 20)}`,
      );
    }
    const owner = "לילו מה קורה עכשיו";
    assertStrictEquals(shouldIgnoreSelfChatMirror(true, owner, false), false);
    assert(parseProjectTrigger(owner, [LILO]));
    assert(parseProjectTrigger("CTO תבדוק מחר", [CTO]));
  },
);

Deno.test(
  "isDefensiveFormattedAgentReply matches multiline agent shape only",
  () => {
    assert(isDefensiveFormattedAgentReply("לילו:\nשלום"));
    assert(!isDefensiveFormattedAgentReply("לילו: שלום"));
    assert(!isDefensiveFormattedAgentReply("https://example.com"));
  },
);

Deno.test("isOwnPrivateEcho matches tenant-scoped outbound rows", async () => {
  const now = new Date("2026-12-17T12:00:00.000Z");
  const db = {
    from(table: string) {
      assertStrictEquals(table, "chat_messages");
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        in() {
          return this;
        },
        gte() {
          return this;
        },
        order() {
          return this;
        },
        limit() {
          return Promise.resolve({
            data: [{ provider: "manus_wa", typed: null }],
            error: null,
          });
        },
      };
    },
  };
  assert(
    await isOwnPrivateEcho(db, {
      tenantId: "t",
      senderPhone: "972521234567",
      messageText: "לילו:\nשלום",
      now,
    }),
  );
});
