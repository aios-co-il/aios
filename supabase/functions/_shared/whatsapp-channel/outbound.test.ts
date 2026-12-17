import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  formatDirectAgentReply,
  formatWhatsAppOutbound,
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

Deno.test("splitWhatsAppSegments breaks long replies", () => {
  const long = `${"מילה ".repeat(900)}סוף`;
  const parts = splitWhatsAppSegments(long);
  assertEquals(parts.length, 2);
  assert(parts[0].length <= 3_500);
  assert(parts.join(" ").includes("סוף"));
});
