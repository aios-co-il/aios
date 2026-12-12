import { assert, assertEquals } from "jsr:@std/assert@1";

/** A source file of the functions folder, as text. */
function source(path: string): string {
  return Deno.readTextFileSync(new URL(`../../../${path}`, import.meta.url));
}

/** How many times `needle` occurs in `text`. */
function count(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

/** handleCarmenMessage's steps, as one text. */
const carmen = [
  "continue/continue-session.ts",
  "start/answer-request.ts",
  "start/start-session.ts",
  "start/request-text.ts",
]
  .map((file) => source(`_shared/carmen/whatsapp-session/${file}`))
  .join("\n");
const runAi = source("_shared/carmen/whatsapp-session/run-ai.ts");

// These steps read the handlers as text, as run-ai-agent/attachments/wiring.test.ts does:
// the webhooks and handleCarmenMessage are too large to run with fakes here (AIO-123).
// Each rule itself is tested beside its module.
Deno.test("WhatsApp pictures are wired only into Carmen's turn", async (t) => {
  await t.step(
    "each webhook hands its picture only to handleCarmenMessage or a project route",
    () => {
      for (const [webhook, maker, calls, projectCalls] of [
        ["green-api-webhook/contact/carmen-turn.ts", "greenApiPicture(", 1, 0],
        ["manus-wa-webhook/group/carmen-turn.ts", "manusPicture(", 1, 0],
        ["manus-wa-webhook/private/carmen-turn.ts", "manusPicture(", 1, 1],
        ["meta-whatsapp-webhook/carmen/carmen-turn.ts", "metaPicture(", 1, 0],
      ] as const) {
        const text = source(webhook);
        const handed = calls + projectCalls;

        assertEquals(count(text, "handleCarmenMessage({"), calls, webhook);
        assertEquals(
          count(text, "routePrivateMessage("),
          projectCalls,
          webhook,
        );
        assertEquals(count(text, `picture: ${maker}`), handed, webhook);
        assertEquals(count(text, maker), handed, webhook);
      }
    },
  );

  await t.step(
    "handleCarmenMessage reads the picture only around the brain's call",
    () => {
      assertEquals(count(carmen, "ctx.picture"), 3);
      assertEquals(count(carmen, "withInboundPicture(\n"), 2);
      for (const call of carmen.split("withInboundPicture(\n").slice(1)) {
        const wrapped = call.slice(0, call.search(/\n\s*\);/));

        assert(wrapped.includes("ctx.picture,"));
        assert(wrapped.includes("runCarmenAI("));
        assert(wrapped.includes("picture.attachments,"));
        assert(wrapped.includes("picture.note +"));
      }
    },
  );

  await t.step(
    "runCarmenAI sends the stored path as the attachments field",
    () => {
      assert(
        runAi.includes("...(attachments.length > 0 ? { attachments } : {}),"),
      );
    },
  );
});

Deno.test("the picture code sends nothing and changes no allowlist", () => {
  const pictureCode = [
    "_shared/carmen/whatsapp-picture/bucket.ts",
    "_shared/carmen/whatsapp-picture/fetch.ts",
    "_shared/carmen/whatsapp-picture/media-host.ts",
    "_shared/carmen/whatsapp-picture/turn.ts",
    "green-api-webhook/inbound-picture.ts",
    "manus-wa-webhook/inbound-picture.ts",
    "meta-whatsapp-webhook/inbound-picture.ts",
  ];
  // Senders, send endpoints and the settings that decide who may wake Carmen.
  const forbidden = [
    /send[A-Z]\w*\(/,
    /routedSend/,
    /\/send/,
    /functions\.invoke/,
    /functions\/v1/,
    /allowed_group_ids/,
    /private_phones/,
    /carmen_access_policies/,
    /carmen_whatsapp_identities/,
    /carmen_client_group_access/,
    /allowedPhones/,
    /\.insert\(|\.update\(|\.upsert\(/,
  ];

  for (const path of pictureCode) {
    const text = source(path);
    for (const pattern of forbidden) {
      assert(!pattern.test(text), `${path} matches ${pattern}`);
    }
  }
});
