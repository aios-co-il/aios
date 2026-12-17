import { assertEquals } from "jsr:@std/assert@1";
import { requiresApproval } from "./approval-decision.ts";

const requireApproval = [
  true,
  "true",
  "True",
  "TRUE",
  "false",
  "yes",
  "1",
  1,
  [],
  {},
  undefined,
  null,
  "",
];

for (const value of requireApproval) {
  Deno.test(`requires approval for ${JSON.stringify(value)}`, () => {
    assertEquals(requiresApproval(value), true);
  });
}

Deno.test("waives approval only for boolean false", () => {
  assertEquals(requiresApproval(false), false);
});
