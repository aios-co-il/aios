import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  FULL_BRAIN_TOOL,
  fastLaneInstructions,
  SPOTIFY_TOOL,
} from "./instructions.ts";

const brief = {
  agencies: [{ name: "דורון אקו", shared: false, clients: ["אקו", "M&M"] }],
  otherClients: [],
  team: [{ name: "דוד", roles: ["owner"] }],
  today: ["דוד ביקש עדכון שבועי ללקוחות"],
};

Deno.test(
  "the fast model knows the org and hands live data to the full brain",
  () => {
    const text = fastLaneInstructions({
      agentName: "כרמן",
      addressLine: "\n\n🙋 פנייה למשתמש: דוד.",
      brief,
      now: new Date("2026-11-07T20:15:00Z"),
    });
    assertStringIncludes(text, "את כרמן");
    assertStringIncludes(text, `יש לך כלי אחד: ${FULL_BRAIN_TOOL}`);
    assertStringIncludes(text, "- סוכנות דורון אקו: אקו, M&M");
    assertStringIncludes(text, "דוד ביקש עדכון שבועי ללקוחות");
    assertStringIncludes(text, "22:15");
    assertStringIncludes(text, "פנייה למשתמש: דוד.");
    // One voice: she never says she passes the turn on.
    assertStringIncludes(text, "לעולם אל תגידי שאת מעבירה");
  },
);

Deno.test(
  "the fast model looks in the shared memory before handing over",
  () => {
    /** The instructions with this shared memory. */
    function textWith(sharedMemory: string): string {
      const now = new Date("2026-11-07T20:15:00Z");
      return fastLaneInstructions({
        agentName: "לילו",
        addressLine: "",
        brief: null,
        sharedMemory,
        now,
      });
    }

    const rule = "לפני שאת מעבירה, חפשי את התשובה בזיכרון המשותף";
    assertStringIncludes(textWith("🧠 זיכרון"), rule);
    assertEquals(textWith("").includes(rule), false);
  },
);

Deno.test("Spotify is named only when its tool is offered", () => {
  const context = {
    agentName: "לילו",
    addressLine: "",
    brief: null,
    now: new Date("2026-11-07T20:15:00Z"),
  };
  const offered = fastLaneInstructions({ ...context, spotify: true });
  assertStringIncludes(offered, SPOTIFY_TOOL);
  assertEquals(fastLaneInstructions(context).includes(SPOTIFY_TOOL), false);
});
