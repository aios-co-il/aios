import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  formatDirectAgentReply,
  formatWhatsAppOutbound,
  MAX_WHATSAPP_SEGMENT_CHARS,
  splitWhatsAppSegments,
} from "./outbound.ts";

Deno.test("formatWhatsAppOutbound uses a Hebrew label first", () => {
  assertEquals(
    formatDirectAgentReply("לילו", "כן, דוד, לילו כאן 🙂"),
    "לילו:\nכן, דוד, לילו כאן 🙂",
  );
  assertStrictEquals(
    formatDirectAgentReply("לילו", "🤖 grok:\nשלום"),
    "לילו:\nשלום",
  );
});

Deno.test(
  "formatWhatsAppOutbound leaves Carmen text without a forced label",
  () => {
    assertEquals(
      formatWhatsAppOutbound("שלום, מה צריך?", null),
      "שלום, מה צריך?",
    );
  },
);

Deno.test(
  "formatWhatsAppOutbound does not mangle urls or technical prefixes",
  () => {
    assertEquals(
      formatWhatsAppOutbound("https://example.com/path", null),
      "https://example.com/path",
    );
    assertEquals(formatWhatsAppOutbound("Error: boom", null), "Error: boom");
    assertEquals(
      formatWhatsAppOutbound("Note: see above", null),
      "Note: see above",
    );
    assertEquals(
      formatWhatsAppOutbound("C:\\temp\\file", null),
      "C:\\temp\\file",
    );
  },
);

Deno.test(
  "splitWhatsAppSegments breaks long replies without truncating",
  () => {
    const long = `${"מילה ".repeat(900)}סוף`;
    const parts = splitWhatsAppSegments(long);
    assert(parts.length >= 2);
    assert(parts[0].length <= MAX_WHATSAPP_SEGMENT_CHARS + 50);
    assert(parts.join(" ").includes("סוף"));
    assert(!parts[0].endsWith("…"));
    assert(parts[1].startsWith("המשך:\n"));
  },
);

Deno.test("splitWhatsAppSegments keeps emoji graphemes intact", () => {
  const unit = "👨‍👩‍👧‍👦";
  const body = unit.repeat(4_500) + "סיום";
  const parts = splitWhatsAppSegments(body);
  assert(parts.length >= 2);
  assert(parts.join("").includes(unit));
});

Deno.test(
  "splitWhatsAppSegments splits outside fences before closing an open fence",
  () => {
    const prose = `פסקה ${"ארוכה ".repeat(900)}`;
    const fenced = "```\nשורת קוד\n```";
    const parts = splitWhatsAppSegments(`${prose}\n\n${fenced}`);
    assert(parts.length >= 2);
    assert(parts[0].includes("פסקה"));
    assert(parts[parts.length - 1].includes("```"));
  },
);
