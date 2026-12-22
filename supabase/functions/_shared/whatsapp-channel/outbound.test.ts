import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  ensureHebrewFirstLine,
  formatDirectAgentReply,
  formatWhatsAppOutbound,
} from "./outbound.ts";
import { whatsAppReplyText } from "../agent-channel/whatsapp-direct-logic.ts";
import { projectHeader, quotedRoute } from "../project-routes/prefix.ts";

const CTO = { id: "route-cto", label: "CTO", emoji: "🛠️" };

Deno.test("formatWhatsAppOutbound", async (t) => {
  await t.step("a Hebrew label opens the reply", () => {
    assertEquals(
      formatDirectAgentReply("לילו", "כן, דוד, לילו כאן 🙂"),
      "לילו:\nכן, דוד, לילו כאן 🙂",
    );
    assertStrictEquals(
      formatDirectAgentReply("לילו", "🤖 grok:\nשלום"),
      "לילו:\nשלום",
    );
  });

  await t.step("Carmen's text gets no forced label", () => {
    assertEquals(
      formatWhatsAppOutbound("שלום, מה צריך?", null),
      "שלום, מה צריך?",
    );
  });

  await t.step(
    "English- and URL-first unlabelled replies open with מענה:",
    () => {
      const lead = "מענה:\n";
      for (const [text, expected] of [
        ["Sure, here is the file", `${lead}Sure, here is the file`],
        ["OK", `${lead}OK`],
        ["Error: boom", `${lead}Error: boom`],
        ["https://example.com/path", `${lead}https://example.com/path`],
      ] as const) {
        assertEquals(formatWhatsAppOutbound(text, null), expected);
      }
    },
  );

  await t.step("a body that starts with המשך: is kept", () => {
    const text = "המשך: זה המשך האמיתי של הסיפור";
    assertEquals(formatWhatsAppOutbound(text, null), text);
  });

  await t.step(
    "every line of a multi-line reply survives, whatever its first line opens with",
    () => {
      const replies = [
        "1. לבדוק את ה-CI\n2. למזג\n3. לפרוס",
        "- ראשון\n- שני\n- שלישי",
        "**סיכום**\nהכל עבר\nאין חסמים",
        "```ts\nconst a = 1;\n```\nזה הקוד",
        "> ציטוט\nתשובה לציטוט",
        "\u200Fשורה עם סימן כיוון\nשורה שנייה",
        "3 משימות פתוחות:\nא\nב",
      ];
      for (const reply of replies) {
        assertEquals(formatWhatsAppOutbound(reply, null), reply);
      }
    },
  );

  await t.step("a Lilo label followed by a list keeps the whole list", () => {
    assertEquals(
      formatDirectAgentReply("לילו", "- אחת\n- שתיים\n- שלוש"),
      "לילו:\n- אחת\n- שתיים\n- שלוש",
    );
  });

  await t.step(
    "a project answer's header survives, so a reply quoting it still finds its route",
    () => {
      const header = `${projectHeader("CTO", "🛠️")}\n1. ה-CI ירוק\n2. אפשר למזג`;
      const sent = formatWhatsAppOutbound(header, null);
      assertEquals(sent, header);
      assertEquals(quotedRoute(sent, [CTO])?.id, "route-cto");
    },
  );
});

Deno.test("ensureHebrewFirstLine", async (t) => {
  await t.step("moves the opening emoji after the first Hebrew word", () => {
    assertEquals(ensureHebrewFirstLine("✅ עברנו על קלוד"), "עברנו ✅ על קלוד");
    assertEquals(formatWhatsAppOutbound("🇮🇱 עדכון", null), "עדכון 🇮🇱");
  });

  await t.step("prepends מענה: only through the outbound formatter", () => {
    assertEquals(ensureHebrewFirstLine("Error: failed"), "Error: failed");
    assertEquals(
      formatWhatsAppOutbound("Error: failed", null),
      "מענה:\nError: failed",
    );
  });

  await t.step("never repeats a word or takes one from a later line", () => {
    assertEquals(
      ensureHebrewFirstLine("🎉 3 משימות פתוחות"),
      "🎉 3 משימות פתוחות",
    );
    assertEquals(
      ensureHebrewFirstLine("🎉 https://x.co\nשלום עולם"),
      "🎉 https://x.co\nשלום עולם",
    );
    assertEquals(ensureHebrewFirstLine("🎉\nשלום עולם"), "🎉\nשלום עולם");
  });

  await t.step("moves a ZWJ emoji whole", () => {
    assertEquals(
      ensureHebrewFirstLine("👨‍👩‍👧‍👦 משפחה מאוחדת\nשורה שנייה"),
      "משפחה 👨‍👩‍👧‍👦 מאוחדת\nשורה שנייה",
    );
  });
});

Deno.test("whatsAppReplyText opens with the route's Hebrew name", async (t) => {
  await t.step("a Hebrew route label is the label itself", () => {
    assertEquals(
      whatsAppReplyText("grok", "All good", "סי טי או"),
      "סי טי או:\nAll good",
    );
  });

  await t.step(
    "a Latin route label without a Hebrew name opens with מענה, never הנה: CTO:",
    () => {
      assertEquals(
        whatsAppReplyText("claude", "All good", "CTO"),
        "מענה מ-CTO:\nAll good",
      );
    },
  );

  await t.step("no label opens with מענה:", () => {
    assertEquals(whatsAppReplyText("grok", "All good"), "מענה:\nAll good");
  });
});
