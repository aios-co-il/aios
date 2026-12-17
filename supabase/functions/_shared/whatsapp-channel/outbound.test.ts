import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  ensureHebrewFirstLine,
  formatDirectAgentReply,
  formatWhatsAppOutbound,
  MAX_WHATSAPP_SEGMENT_CHARS,
  splitWhatsAppSegments,
} from "./outbound.ts";

function assertSegmentSizes(parts: Array<string>): void {
  for (const part of parts) {
    assert(
      part.length <= MAX_WHATSAPP_SEGMENT_CHARS + 40,
      `segment too long: ${part.length} ${part.slice(0, 40)}`,
    );
    assert(!/^[^:]+:\n?$/u.test(part.trim()), `empty label segment: ${part}`);
  }
}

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

Deno.test("ensureHebrewFirstLine puts Hebrew before leading emoji", () => {
  for (const tz of ["UTC", "Asia/Jerusalem"]) {
    Deno.env.set("TZ", tz);
    assertEquals(ensureHebrewFirstLine("✅ עברנו על קלוד"), "עברנו ✅ על קלוד");
    assertEquals(ensureHebrewFirstLine("Hello team"), "הנה: Hello team");
    assertEquals(formatWhatsAppOutbound("🇮🇱 עדכון", null), "עדכון 🇮🇱");
  }
  Deno.env.set("TZ", "UTC");
});

Deno.test(
  "splitWhatsAppSegments breaks long replies without truncating",
  () => {
    const long = `${"מילה ".repeat(900)}סוף`;
    const parts = splitWhatsAppSegments(long);
    assert(parts.length >= 2);
    assertSegmentSizes(parts);
    assert(parts.join(" ").includes("סוף"));
    assert(!parts[0].endsWith("…"));
    assert(parts[1].startsWith("המשך:\n"));
  },
);

Deno.test("QA: 3501-char לילו reply avoids a label-only first segment", () => {
  const body = "א".repeat(3_501);
  const formatted = formatDirectAgentReply("לילו", body);
  const parts = splitWhatsAppSegments(formatted);
  assertEquals(parts.length, 2);
  assert(parts[0].length > "לילו:\n".length + 100);
  assertSegmentSizes(parts);
  assert(parts[0].startsWith("לילו:\n"));
});

Deno.test("QA: [5, 3506]-style split keeps substance in segment 1", () => {
  const body = `${"טקסט ".repeat(3_506)}`;
  const formatted = formatDirectAgentReply("לילו", body);
  const parts = splitWhatsAppSegments(formatted);
  assert(parts.length >= 2);
  assertSegmentSizes(parts);
  assert(parts[0].startsWith("לילו:\n"));
  assert(parts[0].length > 200);
});

Deno.test("splitWhatsAppSegments keeps emoji graphemes intact", () => {
  const unit = "👨‍👩‍👧‍👦";
  const body = unit.repeat(4_500) + "סיום";
  const parts = splitWhatsAppSegments(body);
  assert(parts.length >= 2);
  assert(parts.join("").includes(unit));
});

Deno.test(
  "splitWhatsAppSegments splits outside fences and reopens across segments",
  () => {
    const prose = `פסקה ${"ארוכה ".repeat(900)}`;
    const fenced = "```\nשורת קוד\n```";
    const parts = splitWhatsAppSegments(`${prose}\n\n${fenced}`);
    assert(parts.length >= 2);
    assert(parts[0].includes("פסקה"));
    assert(parts[parts.length - 1].includes("```"));
  },
);

Deno.test("split keeps body that starts with המשך:", () => {
  const text = "המשך: זה המשך האמיתי של הסיפור";
  assertEquals(formatWhatsAppOutbound(text, null), text);
});

Deno.test(
  "splitWhatsAppSegments preserves leading flag grapheme on continuation",
  () => {
    const body = `🇮🇱 ${"פרט ".repeat(3_200)}סוף`;
    const parts = splitWhatsAppSegments(body);
    assert(parts.length >= 2);
    assert(parts.some((p) => p.includes("🇮🇱")));
  },
);
