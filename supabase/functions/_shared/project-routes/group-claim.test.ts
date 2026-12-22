import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { claimingRoute, claimNote } from "./group-claim.ts";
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
