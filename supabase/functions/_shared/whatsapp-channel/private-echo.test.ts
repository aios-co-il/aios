import { assert, assertStrictEquals } from "jsr:@std/assert@1";
import { parseProjectTrigger } from "../project-routes/match.ts";
import type { ProjectRoute } from "../project-routes/route.ts";
import {
  clearOutboundFingerprintsForTests,
  recordOutboundFingerprint,
} from "./outbound-fingerprint.ts";
import {
  agentReplyLabelPattern,
  isConfiguredRouteLabelReply,
} from "./route-reply-label.ts";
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

const ROUTE_LABELS = [LILO.label, CTO.label, "גרוק", "קלוד", "קרסר"];

Deno.test(
  "configured route label replies match Latin and Hebrew labels",
  () => {
    const pattern = agentReplyLabelPattern(ROUTE_LABELS);
    assert(pattern);
    assert(pattern.test("CTO:\nבודק"));
    assert(pattern.test("לילו:\nכן"));
    assert(isConfiguredRouteLabelReply("CTO:\nבודק", ROUTE_LABELS));
    assert(!isConfiguredRouteLabelReply("לילו: שלום", ROUTE_LABELS));
  },
);

Deno.test(
  "echo drop requires outbound match; owner lines still route",
  async () => {
    clearOutboundFingerprintsForTests();
    const echo = "CTO:\nבודק את זה עכשיו";
    recordOutboundFingerprint({
      tenantId: "t",
      chatKey: "972521234567@c.us",
      messageText: echo,
    });
    assertStrictEquals(shouldIgnoreSelfChatMirror(true, true), true);
    const ownerTyped = "לילו:\nתבדוק את ה-PR";
    assertStrictEquals(shouldIgnoreSelfChatMirror(true, false), false);
    assert(parseProjectTrigger("לילו מה קורה עכשיו", [LILO]));
    assert(parseProjectTrigger("CTO תבדוק מחר", [CTO]));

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
            return Promise.resolve({ data: [], error: null });
          },
        };
      },
    };
    assert(
      !(await isOwnPrivateEcho(db, {
        tenantId: "t",
        chatKey: "972521234567@c.us",
        senderPhone: "972521234567",
        messageText: ownerTyped,
        now: new Date("2026-12-17T12:00:00.000Z"),
      })),
    );
  },
);

Deno.test(
  "fingerprint echo matches before DB row and is chat-scoped",
  async () => {
    clearOutboundFingerprintsForTests();
    const text = "לילו כאן — בודקת";
    recordOutboundFingerprint({
      tenantId: "t",
      chatKey: "972521234567",
      messageText: text,
    });
    const dbEmpty = {
      from() {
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
            return Promise.resolve({ data: [], error: null });
          },
        };
      },
    };
    const now = new Date("2026-12-17T12:00:00.000Z");
    assert(
      await isOwnPrivateEcho(dbEmpty, {
        tenantId: "t",
        chatKey: "972521234567@c.us",
        senderPhone: "972521234567",
        messageText: text,
        now,
      }),
    );
    assert(
      !(await isOwnPrivateEcho(dbEmpty, {
        tenantId: "t",
        chatKey: "972509999999@c.us",
        senderPhone: "972509999999",
        messageText: text,
        now,
      })),
    );
  },
);

Deno.test("isOwnPrivateEcho matches tenant-scoped outbound rows", async () => {
  clearOutboundFingerprintsForTests();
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
      chatKey: "972521234567@c.us",
      senderPhone: "972521234567",
      messageText: "לילו:\nשלום",
      now,
    }),
  );
});

Deno.test(
  "isDefensiveFormattedAgentReply matches multiline agent shape only",
  () => {
    assert(isDefensiveFormattedAgentReply("לילו:\nשלום"));
    assert(isDefensiveFormattedAgentReply("CTO:\nשלום"));
    assert(!isDefensiveFormattedAgentReply("לילו: שלום"));
    assert(!isDefensiveFormattedAgentReply("https://example.com"));
  },
);
