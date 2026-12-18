import { assertEquals } from "jsr:@std/assert@1";
import {
  CARMEN_ASSISTANT_NAME,
  DEFAULT_ASSISTANT_NAME,
  FALLBACK_ASSISTANT_NAME,
  MARKETING_CAPTAIN_TENANT_ID,
  defaultAssistantName,
  orgAssistantName,
  orgDefaultAssistantName,
  personalAssistantName,
} from "./assistant-name.ts";

Deno.test("defaultAssistantName", async (t) => {
  await t.step("falls back to Carmen when unset or blank", () => {
    assertEquals(FALLBACK_ASSISTANT_NAME, "כרמן");
    assertEquals(defaultAssistantName(undefined), "כרמן");
    assertEquals(defaultAssistantName(null), "כרמן");
    assertEquals(defaultAssistantName("   "), "כרמן");
  });

  await t.step("uses configured env override when present", () => {
    assertEquals(defaultAssistantName(" לילו "), "לילו");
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

const DMM_TENANT_ID = "11111111-1111-4111-8111-111111111111";

Deno.test("the default name is per organization", async (t) => {
  await t.step(
    "Marketing Captain defaults to Lilo, other orgs to Carmen",
    () => {
      assertEquals(
        orgDefaultAssistantName(MARKETING_CAPTAIN_TENANT_ID),
        "לילו",
      );
      assertEquals(orgDefaultAssistantName(DMM_TENANT_ID), "כרמן");
      assertEquals(orgDefaultAssistantName(null), DEFAULT_ASSISTANT_NAME);
      assertEquals(orgDefaultAssistantName(undefined), DEFAULT_ASSISTANT_NAME);
    },
  );

  await t.step("an unnamed Carmen agent gets its own org's default", () => {
    const carmen = { name: "Carmen", metadata: null };
    assertEquals(
      orgAssistantName({ ...carmen, tenant_id: MARKETING_CAPTAIN_TENANT_ID }),
      "לילו",
    );
    assertEquals(
      orgAssistantName({ ...carmen, tenant_id: DMM_TENANT_ID }),
      "כרמן",
    );
    assertEquals(orgAssistantName(null, MARKETING_CAPTAIN_TENANT_ID), "לילו");
    assertEquals(orgAssistantName(null, DMM_TENANT_ID), "כרמן");
  });

  await t.step("a name the owner set wins in every org", () => {
    const named = { name: "מיני מי", metadata: {} };
    assertEquals(
      orgAssistantName({ ...named, tenant_id: MARKETING_CAPTAIN_TENANT_ID }),
      "מיני מי",
    );
    assertEquals(
      orgAssistantName({ ...named, tenant_id: DMM_TENANT_ID }),
      "מיני מי",
    );
  });
});
