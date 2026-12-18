import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  formatDirectAgentReply,
  MAX_WHATSAPP_SEGMENT_CHARS,
  MAX_WHATSAPP_SEGMENTS,
  splitWhatsAppSegments,
} from "./outbound.ts";
import { graphemeCount } from "./outbound-graphemes.ts";
import { withConsoleLines } from "../testing/console-errors.ts";

const MARKER = "התשובה קוצרה";

/** Every segment fits WhatsApp's limit and carries more than its label. */
function assertSegmentSizes(parts: Array<string>): void {
  for (const part of parts) {
    assert(
      graphemeCount(part) <= MAX_WHATSAPP_SEGMENT_CHARS,
      `segment too long: ${graphemeCount(part)} ${part.slice(0, 40)}`,
    );
    assert(!/^[^:]+:\n?$/u.test(part.trim()), `empty label segment: ${part}`);
  }
}

/** The body text of the segments, labels and fences the split added left out. */
function words(parts: Array<string>): Array<string> {
  return parts
    .map((part, index) => (index > 0 ? part.replace(/^המשך:\n/u, "") : part))
    .join("\n")
    .split(/\s+/u)
    .filter((word) => word && word !== "```");
}

Deno.test("splitWhatsAppSegments", async (t) => {
  await t.step("breaks a long reply without losing a word", () => {
    const long = `${"מילה ".repeat(900)}סוף`;
    const parts = splitWhatsAppSegments(long);
    assert(parts.length >= 2);
    assertSegmentSizes(parts);
    assertEquals(words(parts), long.split(" "));
    assert(parts[1].startsWith("המשך:\n"));
  });

  await t.step(
    "a 3501-char לילו reply has substance in its first segment",
    () => {
      const parts = splitWhatsAppSegments(
        formatDirectAgentReply("לילו", "א".repeat(3_501)),
      );
      assertEquals(parts.length, 2);
      assert(parts[0].startsWith("לילו:\n"));
      assert(parts[0].length > "לילו:\n".length + 100);
      assertSegmentSizes(parts);
    },
  );

  await t.step("keeps emoji graphemes whole and within the limit", () => {
    const unit = "👨‍👩‍👧‍👦";
    const parts = splitWhatsAppSegments(unit.repeat(4_500) + "סיום");
    assert(parts.length >= 2);
    assertSegmentSizes(parts);
    for (const part of parts) {
      const body = part.replace(/^המשך:\n/u, "").replace("סיום", "");
      assertEquals(body.replaceAll(unit, ""), "");
    }
  });

  await t.step("keeps a leading flag on the first segment", () => {
    const parts = splitWhatsAppSegments(`🇮🇱 ${"פרט ".repeat(3_200)}סוף`);
    assert(parts[0].startsWith("🇮🇱 "));
  });

  await t.step(
    "a code block longer than a segment is cut inside it, fenced on both sides",
    () => {
      const code = Array.from({ length: 900 }, (_, i) => `line_${i} = ${i};`);
      const parts = splitWhatsAppSegments(
        `פסקה\n\n\`\`\`py\n${code.join("\n")}\n\`\`\`\nסוף`,
      );
      assert(parts.length >= 3);
      assertSegmentSizes(parts);
      for (const part of parts) {
        assertEquals((part.match(/```/g) ?? []).length % 2, 0, part.slice(-80));
      }
      assert(parts[parts.length - 1].endsWith("סוף"));
    },
  );

  await t.step(
    "a long label's first segment stays within the limit when a short tail is folded",
    () => {
      const label = `${"שם ארוך ".repeat(8).trim()}:`;
      const body = `${"א".repeat(MAX_WHATSAPP_SEGMENT_CHARS - 30)}\n\nסוף`;
      const parts = splitWhatsAppSegments(`${label}\n${body}`);
      assertSegmentSizes(parts);
      assertEquals(words(parts).at(-1), "סוף");
    },
  );

  await t.step(
    "a reply longer than every segment together ends with the truncation marker and logs what was cut",
    async () => {
      const huge = `${"מילה ".repeat(12_000)}סוף`;
      const { result: parts, logged } = await withConsoleLines("warn", () =>
        Promise.resolve(splitWhatsAppSegments(huge)),
      );
      assertEquals(parts.length, MAX_WHATSAPP_SEGMENTS);
      assertSegmentSizes(parts);
      assert(parts[parts.length - 1].includes(MARKER));
      assert(logged.includes("outbound reply truncated"), logged);
    },
  );

  await t.step("a reply that fits sends every word, with no marker", () => {
    const fits = `${"מילה ".repeat(5_000)}סוף`;
    const parts = splitWhatsAppSegments(fits);
    assert(parts.length < MAX_WHATSAPP_SEGMENTS);
    assert(!parts.some((part) => part.includes(MARKER)));
    assertEquals(words(parts), fits.split(" "));
  });
});
