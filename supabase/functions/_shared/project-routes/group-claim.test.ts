import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { claimGroupForOwner, claimingRoute, claimNote } from "./group-claim.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { ProjectRoute } from "./route.ts";

/** Lilo's route: David's phone owns it. */
const LILO: ProjectRoute = {
  id: "lilo",
  tenant_id: "tenant",
  owner_user_id: "david",
  trigger_word: "לילו",
  aliases: ["PA"],
  label: "לילו",
  description: null,
  cloud_session_id: "session_abc",
  allowed_phones: ["0500000001"],
  emoji: "🐙",
  is_default: true,
  engine: "claude",
  grok_webhook_url: null,
  grok_webhook_auth: null,
  grok_webhook_signature_header: null,
};

Deno.test(
  "claimingRoute: the owner naming the project brings the group",
  () => {
    assertEquals(
      claimingRoute("לילו, תכירי את הקבוצה", "972500000001", [LILO])?.id,
      "lilo",
    );
  },
);

Deno.test("claimingRoute: anyone else, or no name, claims nothing", () => {
  // A client in the group writes Lilo's name: the group stays unbound.
  assertEquals(claimingRoute("לילו מה המצב", "972521234567", [LILO]), null);
  // The owner without the project's name: Carmen's as before.
  assertEquals(claimingRoute("מה המצב", "972500000001", [LILO]), null);
  // No resolvable phone.
  assertEquals(claimingRoute("לילו היי", null, [LILO]), null);
});

Deno.test("claimNote: names the project and the group", () => {
  for (const destination of [LILO, "connection"] as const) {
    const note = claimNote(LILO, "שיווק תקוע תיווך", destination);
    assertStringIncludes(note, "🐙 *לילו*");
    assertStringIncludes(note, "שיווק תקוע תיווך");
  }
  assertStringIncludes(claimNote(LILO, "QA", LILO), "אליי");
});

const GROUP = "120363000000000001@g.us";

/** The owner names the project in a new group; `answers` is what each database function returns. */
async function claim(
  answers: Record<string, { data?: unknown; error?: { message: string } }>,
) {
  const rpcs: Array<{ name: string; args: unknown }> = [];
  /** One query chain on a table. */
  function from(table: string) {
    let rows: Array<unknown> =
      table === "whatsapp_groups"
        ? [{ id: "g", is_blocked: false, group_name: "QA" }]
        : [LILO];
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      in: () => chain,
      is: () => chain,
      order: () => chain,
      limit: () => chain,
      contains: () => {
        rows = [];
        return chain;
      },
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      then: (resolve: (value: unknown) => unknown) =>
        resolve({ data: rows, error: null }),
    };
    return chain;
  }
  /** Records the call and gives its answer. */
  function rpc(name: string, args: unknown) {
    rpcs.push({ name, args });
    return Promise.resolve({ data: null, error: null, ...answers[name] });
  }
  const destination = await claimGroupForOwner(
    { from, rpc } as unknown as DbClient,
    {
      tenantId: "tenant",
      integrationId: null,
      connectionUserId: null,
      groupChatId: GROUP,
      authorPhone: "972500000001",
      senderName: null,
      messageText: "לילו, תכירי את הקבוצה",
    },
  );
  return { destination, rpcs };
}

Deno.test("claimGroupForOwner", async (t) => {
  await t.step(
    "binds the group to the project in an org without a connection",
    async () => {
      const { destination, rpcs } = await claim({
        claude_group_chat_claim: { data: false },
        carmen_project_route_add_group: { data: true },
      });
      assertEquals(destination, LILO);
      assertEquals(rpcs[1], {
        name: "carmen_project_route_add_group",
        args: { p_route_id: "lilo", p_group_chat_id: GROUP },
      });
    },
  );

  await t.step(
    "binds it to the org's connection, never the project, when there is one",
    async () => {
      const { destination, rpcs } = await claim({
        claude_group_chat_claim: { data: true },
      });
      assertEquals(destination, "connection");
      assertEquals(rpcs[0], {
        name: "claude_group_chat_claim",
        args: { p_tenant_id: "tenant", p_group_chat_id: GROUP },
      });
      assertEquals(
        rpcs.some((call) => call.name === "carmen_project_route_add_group"),
        false,
      );
    },
  );

  await t.step("binds nothing when the database refuses", async () => {
    const error = { message: "down" };
    const first = await claim({ claude_group_chat_claim: { error } });
    assertEquals(first.destination, null);
    assertEquals(first.rpcs.length, 1);
    const second = await claim({
      claude_group_chat_claim: { data: false },
      carmen_project_route_add_group: { error },
    });
    assertEquals(second.destination, null);
  });
});
