import { assertEquals } from "jsr:@std/assert@1";
import { checkIntakeSecret } from "./intake-auth.ts";

Deno.test("a secret saved with a trailing newline still matches", () => {
  assertEquals(checkIntakeSecret("abc123\n", "abc123"), "ok");
  assertEquals(checkIntakeSecret("abc123", " abc123 "), "ok");
});

Deno.test("each refusal names its reason", () => {
  assertEquals(checkIntakeSecret(undefined, "abc123"), "not_configured");
  assertEquals(checkIntakeSecret("abc123", null), "missing");
  assertEquals(checkIntakeSecret("abc123", "abc124"), "mismatch");
});
