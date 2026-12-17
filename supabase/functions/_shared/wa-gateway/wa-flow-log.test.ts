import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { maskPhoneDigits } from "./wa-flow-log.ts";

Deno.test("maskPhoneDigits keeps last four digits", () => {
  assertEquals(maskPhoneDigits("972549696673"), "***6673");
  assertEquals(maskPhoneDigits(null), null);
});
