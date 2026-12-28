import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import type { ToolExecutionContext } from "../tool-context.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeSendWhatsappList } from "./send-whatsapp-list.ts";

const LINE = "88888888-8888-4888-8888-888888888888";
const REVISION = "2026-01-01T00:00:00Z";

type Setup = {
  got?: Array<string>;
  lineFound?: boolean;
  context?: Partial<ToolExecutionContext>;
};

/** Runs the tool against an org whose line already sent the text to `got`. */
async function send(
  args: Record<string, unknown>,
  { got = [], lineFound = true, context: over = {} }: Setup = {},
) {
  const { context, calls } = executorClient(
    (request: Request) => {
      const path = new URL(request.url).pathname.split("/").at(-1);
      switch (path) {
        case "tenant_integrations":
          return lineFound ? { id: LINE } : null;
        case "line_text_recipients":
          return got.map((phone) => ({ phone }));
        case "broadcasts":
          return { id: "b-1", updated_at: REVISION };
        case "broadcast-enqueue":
          return { success: true, total: 2, revision: REVISION };
        default:
          return [];
      }
    },
    200,
    { surface: "agent_direct", actorUserId: "u1", ...over },
  );
  const result: Record<string, unknown> = await executeSendWhatsappList(
    { message: "שלום", integrationId: LINE, ...args } as never,
    context,
  );
  const draft = calls.find(
    (c) => c.method === "POST" && c.url.includes("/rest/v1/broadcasts"),
  )?.body as Record<string, unknown> | undefined;
  return { result, draft, calls };
}

Deno.test(
  "starts one paced, capped broadcast in the caller's org",
  async () => {
    const { result, draft, calls } = await send({
      phones: ["052-111-1111", "+972 52 222 2222", "0521111111"],
    });
    assertEquals(result.success, true);
    assertEquals(result.sending_to, 2);
    assertEquals(draft?.tenant_id, "t1");
    assertEquals(draft?.integration_id, LINE);
    assertEquals(draft?.throttle_min_seconds, 6);
    assertEquals(draft?.throttle_max_seconds, 20);
    assertEquals(draft?.line_daily_cap, 100);
    assertEquals(draft?.audience_filter, {
      source: "manual",
      manualContacts: ["972521111111", "972522222222"],
    });
    const started = calls.filter(
      (c) => (c.body as { status?: string } | null)?.status === "sending",
    );
    assertEquals(started.length, 1);
    assertStringIncludes(started[0].url, "tenant_id=eq.t1");
  },
);

Deno.test(
  "leaves out who got the text and numbers it can't send to",
  async () => {
    const { result, draft } = await send(
      { phones: ["0521111111", "0522222222", "+1 555 123 4567", "12"] },
      { got: ["052-1111111"] },
    );
    assertEquals(draft?.audience_filter, {
      source: "manual",
      manualContacts: ["972522222222"],
    });
    assertEquals(result.already_got_this_message, 1);
    assertEquals(result.invalid_phones, ["+1 555 123 4567", "12"]);
  },
);

Deno.test("sends nothing when everyone got it already", async () => {
  const { result, draft } = await send(
    { phones: ["0521111111"] },
    { got: ["972521111111"] },
  );
  assertEquals(draft, undefined);
  assertEquals(result.already_got_this_message, 1);
  assertEquals("error" in result, true);
});

Deno.test("refuses a line that is not the org's", async () => {
  let message = "";
  let created: unknown;
  try {
    const { draft } = await send(
      { phones: ["0521111111"] },
      { lineFound: false },
    );
    created = draft;
  } catch (e) {
    message = e instanceof Error ? e.message : String(e);
  }
  assertEquals(message, "integration_not_authorized");
  assertEquals(created, undefined);
});

Deno.test("is closed to the in-app chat, and to an empty call", async () => {
  const phones = ["0521111111"];
  const chat = await send({ phones }, { context: { surface: "chat" } });
  assertEquals(chat.calls.length, 0);
  assertEquals("error" in chat.result, true);
  const empty = await send({ phones: [] });
  assertEquals(empty.calls.length, 0);
  assertEquals("error" in empty.result, true);
});
