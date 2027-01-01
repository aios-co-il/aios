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
  allowed_phones: ["0507677613"],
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
      claimingRoute("לילו, תכירי את הקבוצה", "972507677613", [LILO])?.id,
      "lilo",
    );
  },
);

Deno.test("claimingRoute: anyone else, or no name, claims nothing", () => {
  // A client in the group writes Lilo's name: the group stays unbound.
  assertEquals(claimingRoute("לילו מה המצב", "972521234567", [LILO]), null);
  // The owner without the project's name: Carmen's as before.
  assertEquals(claimingRoute("מה המצב", "972507677613", [LILO]), null);
  // No resolvable phone.
  assertEquals(claimingRoute("לילו היי", null, [LILO]), null);
});

Deno.test("claimNote: names the project and the group", () => {
  const note = claimNote(LILO, "שיווק תקוע תיווך");
  assertStringIncludes(note, "🐙 *לילו*");
  assertStringIncludes(note, "שיווק תקוע תיווך");
});

Deno.test(
  "claimGroupForOwner: the group joins the org's connection, never the project",
  async () => {
    const rpcs: Array<{ name: string; args: unknown }> = [];
    /** One query chain on a table. */
    function from(table: string) {
      const data =
        table === "whatsapp_groups"
          ? [{ id: "g", is_blocked: false, group_name: "QA" }]
          : [LILO];
      let rows: Array<unknown> = data;
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        contains: () => {
          rows = [];
          return chain;
        },
        then: (resolve: (value: unknown) => unknown) =>
          resolve({ data: rows, error: null }),
      };
      return chain;
    }
    /** The org has no connection, so the claim adds nothing. */
    function rpc(name: string, args: unknown) {
      rpcs.push({ name, args });
      return Promise.resolve({ data: false, error: null });
    }

    const claimed = await claimGroupForOwner(
      { from, rpc } as unknown as DbClient,
      {
        tenantId: "tenant",
        integrationId: null,
        connectionUserId: null,
        groupChatId: "120363000000000001@g.us",
        authorPhone: "972507677613",
        senderName: null,
        messageText: "לילו, תכירי את הקבוצה",
      },
    );

    assertEquals(claimed, false);
    assertEquals(rpcs, [
      {
        name: "claude_group_chat_claim",
        args: {
          p_tenant_id: "tenant",
          p_group_chat_id: "120363000000000001@g.us",
        },
      },
    ]);
  },
);
