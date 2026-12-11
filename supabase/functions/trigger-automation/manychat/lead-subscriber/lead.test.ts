import { assertEquals } from "jsr:@std/assert@1";
import { leadPhoneCandidates } from "./lead.ts";
import { hasLeadTag } from "./tag.ts";

Deno.test(
  "leadPhoneCandidates tries international, local and raw forms",
  () => {
    assertEquals(leadPhoneCandidates("050-999 (8888)"), [
      "+972509998888",
      "972509998888",
      "0509998888",
      "0509998888",
      "0509998888",
    ]);
  },
);

Deno.test("hasLeadTag treats an empty or none tag as no tag", () => {
  assertEquals(hasLeadTag("42"), true);
  assertEquals(hasLeadTag("none"), false);
  assertEquals(hasLeadTag(undefined), false);
});
