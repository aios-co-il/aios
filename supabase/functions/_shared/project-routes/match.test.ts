import { assertEquals } from "jsr:@std/assert@1";
import {
  findProjectByName,
  parseProjectTrigger,
  type ProjectRoute,
} from "./match.ts";

/** A route with the fields matching reads. */
function route(
  trigger: string,
  label: string,
  aliases: Array<string> = [],
): ProjectRoute {
  return {
    id: `route-${trigger}`,
    tenant_id: "tenant",
    owner_user_id: "david",
    trigger_word: trigger,
    aliases,
    label,
    description: null,
    cloud_session_id: "session_abc",
    allowed_phones: [],
    emoji: null,
    is_default: false,
    engine: "claude",
  };
}

const ROUTES = [
  route("PA", "PA", ["העוזר האישי"]),
  route("CTO", "CTO"),
  route("שיווק", "שיווק", ["marketing"]),
];

Deno.test("parseProjectTrigger", async (t) => {
  await t.step("reads past Carmen's name opening the message", () => {
    assertEquals(
      parseProjectTrigger("מיני מי CTO תבדוק את ה-CI", ROUTES)?.content,
      "תבדוק את ה-CI",
    );
    assertEquals(
      parseProjectTrigger("היי כרמן, PA מה יש לי מחר?", ROUTES)?.route.label,
      "PA",
    );
    assertEquals(parseProjectTrigger("כרמן מה שלומך?", ROUTES), null);
  });

  await t.step("routes a message that opens with a word, in any case", () => {
    assertEquals(
      parseProjectTrigger("pa: מה יש לי מחר?", ROUTES)?.route.label,
      "PA",
    );
    assertEquals(
      parseProjectTrigger("  CTO תפתח טיקט", ROUTES)?.content,
      "תפתח טיקט",
    );
    assertEquals(
      parseProjectTrigger("שיווק - מה המצב", ROUTES)?.content,
      "מה המצב",
    );
  });

  await t.step("ignores a word that is only the start of another word", () => {
    assertEquals(parseProjectTrigger("Pancake recipe", ROUTES), null);
    assertEquals(parseProjectTrigger("CTOs are busy", ROUTES), null);
  });

  await t.step("ignores the word inside the message", () => {
    assertEquals(parseProjectTrigger("תשאלי את PA", ROUTES), null);
  });

  await t.step("sends the word alone to the project as it is", () => {
    assertEquals(parseProjectTrigger("CTO", ROUTES)?.content, "CTO");
    assertEquals(parseProjectTrigger("כרמן PA", ROUTES)?.content, "PA");
  });
});

Deno.test("parseProjectTrigger on voice notes and aliases", async (t) => {
  await t.step("reads past a voice note's 🎤", () => {
    assertEquals(
      parseProjectTrigger("🎤 CTO תבדוק את השרת", ROUTES)?.content,
      "תבדוק את השרת",
    );
    assertEquals(
      parseProjectTrigger("🎤 מיני מי, PA תזכיר לי", ROUTES)?.route
        .trigger_word,
      "PA",
    );
  });

  await t.step("routes a message that opens with an alias", () => {
    const routed = parseProjectTrigger("🎤 העוזר האישי תקבע פגישה מחר", ROUTES);
    assertEquals(routed?.route.trigger_word, "PA");
    assertEquals(routed?.content, "תקבע פגישה מחר");
  });

  await t.step("ignores an alias that only starts another word", () => {
    assertEquals(parseProjectTrigger("marketingops עובד?", ROUTES), null);
  });
});

Deno.test("findProjectByName", async (t) => {
  await t.step("matches the word, the label or an alias", () => {
    assertEquals(findProjectByName("ה-PA", ROUTES)?.trigger_word, "PA");
    assertEquals(findProjectByName("[CTO]", ROUTES)?.trigger_word, "CTO");
    assertEquals(findProjectByName("Marketing", ROUTES)?.trigger_word, "שיווק");
    assertEquals(findProjectByName("העוזר האישי", ROUTES)?.trigger_word, "PA");
  });

  await t.step("finds nothing for an unknown or empty name", () => {
    assertEquals(findProjectByName("כספים", ROUTES), null);
    assertEquals(findProjectByName("  ", ROUTES), null);
  });
});

Deno.test("parseProjectTrigger after a greeting (aios#1671)", async (t) => {
  const routes = [...ROUTES, route("לילו", "לילו")];

  await t.step("routes 'היי <name>' to the project", () => {
    const routed = parseProjectTrigger("היי לילו, מה יש לי מחר?", routes);
    assertEquals(routed?.route.trigger_word, "לילו");
    assertEquals(routed?.content, "מה יש לי מחר?");
    assertEquals(
      parseProjectTrigger("hey CTO תבדוק", routes)?.route.label,
      "CTO",
    );
  });

  await t.step("routes a voice note whose transcript garbled the name", () => {
    const routed = parseProjectTrigger("🎤 היי לילאן בן שוהם", routes);
    assertEquals(routed?.route.trigger_word, "לילו");
    assertEquals(routed?.content, "בן שוהם");
  });

  await t.step("keeps the forgiving match to greeted voice notes", () => {
    assertEquals(parseProjectTrigger("היי לילאן בן שוהם", routes), null);
    assertEquals(parseProjectTrigger("🎤 לילאן בן שוהם", routes), null);
    assertEquals(parseProjectTrigger("🎤 היי מה נשמע", routes), null);
    assertEquals(parseProjectTrigger("היי מה נשמע", routes), null);
  });
});

Deno.test(
  "parseProjectTrigger on transcribed voice notes (aios#1671)",
  async (t) => {
    const routes = [...ROUTES, route("לילו", "לילו")];

    await t.step("reads past 'איי' and finds the name", () => {
      const routed = parseProjectTrigger("🎤 איי לילו פיאר, שומעת", routes);
      assertEquals(routed?.route.trigger_word, "לילו");
      assertEquals(routed?.content, "פיאר, שומעת");
    });

    await t.step(
      "finds the name as a voice note's second or third word",
      () => {
        assertEquals(
          parseProjectTrigger("🎤 אוקיי טוב לילו מה נשמע", routes)?.content,
          "מה נשמע",
        );
        assertEquals(
          parseProjectTrigger("🎤 אחת שתיים שלוש לילו", routes),
          null,
        );
        assertEquals(parseProjectTrigger("תשאלי את לילו", routes), null);
      },
    );

    await t.step("routes 'ליליו' and 'לילאן' after a greeting", () => {
      assertEquals(
        parseProjectTrigger("🎤 היי ליליו מה המצב", routes)?.route.label,
        "לילו",
      );
      assertEquals(
        parseProjectTrigger("🎤 היי לילאן בן שוהם", routes)?.route.label,
        "לילו",
      );
      assertEquals(parseProjectTrigger("🎤 אני לילה לא ישנתי", routes), null);
    });
  },
);
