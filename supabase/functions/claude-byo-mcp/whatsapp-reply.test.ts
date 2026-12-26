import { assertEquals } from "jsr:@std/assert@1";
import { sendFiles } from "./send-files.ts";
import type { Ctx } from "./store.ts";
import { parseReplyArgs, whatsappReply } from "./whatsapp-reply.ts";

const ok = {
  request_id: "6ad8f321-25db-4a04-8e44-e57a7c8961b2",
  reply_key: "a".repeat(36),
  text: " שלום ",
};

Deno.test("parseReplyArgs takes the request, its key and the text", () => {
  assertEquals(parseReplyArgs(ok), {
    requestId: ok.request_id,
    replyKey: ok.reply_key,
    text: "שלום",
  });
  assertEquals(
    (parseReplyArgs({ ...ok, text: "x".repeat(5000) }) as { text: string }).text
      .length,
    4000,
  );
});

Deno.test("parseReplyArgs refuses a bad id, key or empty text", () => {
  assertEquals("error" in parseReplyArgs({ ...ok, request_id: "x" }), true);
  assertEquals("error" in parseReplyArgs({ ...ok, reply_key: "short" }), true);
  assertEquals("error" in parseReplyArgs({ ...ok, text: "  " }), true);
  assertEquals("error" in parseReplyArgs({}), true);
});

/** What whatsappReply asked the database and the sender for one org's member. */
async function replyAs(ctx: Ctx, line: string, phone: string) {
  const lookups: Array<Record<string, unknown>> = [];
  const sent: Array<Record<string, unknown>> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    if (String(input).includes("/rest/v1/tenant_claude_requests")) {
      return Promise.resolve(Response.json([{ voice_note: false }]));
    }
    const body = JSON.parse(String(init?.body));
    if (String(input).endsWith("/rpc/tenant_claude_request_reply")) {
      lookups.push(body);
      return Promise.resolve(
        Response.json([{ integration_id: line, chat_phone: phone }]),
      );
    }
    sent.push(body);
    return Promise.resolve(Response.json({ success: true }));
  };
  try {
    assertEquals(await whatsappReply(ctx, ok), { ok: true, sent: true });
  } finally {
    globalThis.fetch = realFetch;
  }
  return { lookups, sent };
}

const MEMBERS = [
  { org: "org-1", user: "user-1", line: "line-1", phone: "972500000001" },
  { org: "org-2", user: "user-2", line: "line-2", phone: "972500000002" },
];

for (const { org, user, line, phone } of MEMBERS) {
  Deno.test(
    `whatsappReply answers in ${org} as its own signed-in member`,
    async () => {
      const ctx = { tenantId: org, userId: user, scope: "read" as const };
      const { lookups, sent } = await replyAs(ctx, line, phone);
      assertEquals(lookups, [
        {
          p_tenant_id: org,
          p_user_id: user,
          p_request_id: ok.request_id,
          p_reply_key: ok.reply_key,
        },
      ]);
      assertEquals(sent, [
        {
          integrationId: line,
          tenantId: org,
          phoneNumber: phone,
          senderUserId: user,
          message: "שלום",
          sendKind: "staff_alert",
        },
      ]);
    },
  );
}

Deno.test(
  "whatsappReply sends nothing when a file can't go with it",
  async () => {
    const realFetch = globalThis.fetch;
    const called: Array<string> = [];
    globalThis.fetch = (input) => {
      called.push(String(input));
      return Promise.resolve(Response.json({}));
    };
    try {
      const ctx = {
        tenantId: "org-1",
        userId: "user-1",
        scope: "read" as const,
      };
      const answer = await whatsappReply(ctx, {
        ...ok,
        files: ["http://x/a.png"],
      });
      assertEquals("error" in (answer as object), true);
      assertEquals(called, []);
    } finally {
      globalThis.fetch = realFetch;
    }
  },
);

Deno.test(
  "sendFiles reaches the request's own chat and line, and reports a file that failed",
  async () => {
    const realFetch = globalThis.fetch;
    const sent: Array<Record<string, unknown>> = [];
    globalThis.fetch = (input, init) => {
      assertEquals(String(input).endsWith("/send-manus-wa-file"), true);
      sent.push(JSON.parse(String(init?.body)));
      return Promise.resolve(
        sent.length === 1
          ? Response.json({ success: true })
          : Response.json(
              { success: false, delivered: "unknown" },
              { status: 202 },
            ),
      );
    };
    const file = (name: string, mime: string) => ({
      kept: true as const,
      mime,
      path: name,
      attachment: {
        name,
        url: `https://signed/${name}`,
        type: "file" as const,
      },
    });
    try {
      const report = await sendFiles(
        { tenantId: "org-1", userId: "user-1", scope: "read" },
        { integration_id: "line-1", chat_phone: "972500000001" },
        [file("a.png", "image/png"), file("b.pdf", "application/pdf")],
      );
      assertEquals(report.files_sent, 1);
      assertEquals(report.files_not_confirmed, ["b.pdf"]);
    } finally {
      globalThis.fetch = realFetch;
    }
    assertEquals(sent[0], {
      integrationId: "line-1",
      tenantId: "org-1",
      phoneNumber: "972500000001",
      senderUserId: "user-1",
      fileUrl: "https://signed/a.png",
      mimeType: "image/png",
      filename: "a.png",
      sendKind: "staff_alert",
    });
  },
);
