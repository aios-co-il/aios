import { assertStrictEquals } from "jsr:@std/assert@1";
import { samePhone } from "./same-phone.ts";

Deno.test("samePhone matches full phones only, never a short suffix", () => {
  assertStrictEquals(samePhone("972545612156", "054-561-2156"), true);
  assertStrictEquals(samePhone("972545612156", "2156"), false);
  assertStrictEquals(samePhone("2156", "2156"), false);
  assertStrictEquals(samePhone("972545612156", "972545612157"), false);
  assertStrictEquals(samePhone(null, "972545612156"), false);
});
