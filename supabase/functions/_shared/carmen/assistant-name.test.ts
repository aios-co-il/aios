import { assertEquals } from "jsr:@std/assert@1";
import {
  CARMEN_ASSISTANT_NAME,
  DEFAULT_ASSISTANT_NAME,
  FALLBACK_ASSISTANT_NAME,
  defaultAssistantName,
  orgAssistantName,
  personalAssistantName,
} from "./assistant-name.ts";

Deno.test("defaultAssistantName", async (t) => {
  await t.step("falls back to Lilo when unset or blank", () => {
    assertEquals(FALLBACK_ASSISTANT_NAME, "לילו");
    assertEquals(defaultAssistantName(undefined), "לילו");
    assertEquals(defaultAssistantName(null), "לילו");
    assertEquals(defaultAssistantName("   "), "לילו");
  });

  await t.step("uses configured env override when present", () => {
    assertEquals(defaultAssistantName(" כרמן "), "כרמן");
  });
});

Deno.test("orgAssistantName", async (t) => {
  await t.step("uses the display name the owner set", () => {
    assertEquals(
      orgAssistantName({
        name: "כרמן",
        metadata: { visual_identity: { displayName: " מיני מי " } },
      }),
      "מיני מי",
    );
  });

  await t.step(
    "uses the agent's own name when it is not a Carmen variant",
    () => {
      assertEquals(
        orgAssistantName({ name: "מיני מי", metadata: {} }),
        "מיני מי",
      );
    },
  );

  await t.step("keeps כרמן for an agent still named Carmen", () => {
    // The profile saves the agent's name as its display name until the owner changes it.
    assertEquals(
      orgAssistantName({
        name: "Carmen",
        metadata: { visual_identity: { displayName: "Carmen" } },
      }),
      CARMEN_ASSISTANT_NAME,
    );
    assertEquals(
      orgAssistantName({ name: "Carmen AI", metadata: null }),
      CARMEN_ASSISTANT_NAME,
    );
    assertEquals(
      orgAssistantName({
        name: "כרמן",
        metadata: { visual_identity: { displayName: "  " } },
      }),
      CARMEN_ASSISTANT_NAME,
    );
  });

  await t.step("keeps לילו for an agent renamed to Lilo", () => {
    assertEquals(
      orgAssistantName({
        name: "לילו",
        metadata: { visual_identity: { displayName: "כרמן" } },
      }),
      "לילו",
    );
  });

  await t.step("falls back to DEFAULT_ASSISTANT_NAME without a name", () => {
    assertEquals(orgAssistantName(null), DEFAULT_ASSISTANT_NAME);
    assertEquals(
      orgAssistantName({ name: " ", metadata: null }),
      DEFAULT_ASSISTANT_NAME,
    );
  });
});

Deno.test(
  "personalAssistantName prefers custom display name, then persona, then org",
  () => {
    assertEquals(personalAssistantName("AIOS", "מיני מי", " לילו "), "לילו");
    assertEquals(personalAssistantName("AIOS", "מיני מי", " "), "AIOS");
    assertEquals(personalAssistantName("AIOS", "מיני מי"), "AIOS");
    assertEquals(personalAssistantName(null, "מיני מי"), "מיני מי");
    assertEquals(personalAssistantName(" ", "כרמן"), "כרמן");
  },
);
