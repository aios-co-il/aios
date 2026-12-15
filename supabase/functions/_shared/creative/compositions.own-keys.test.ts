// isCompositionId and compositionById only accept the catalog's own ids, never
// names inherited from Object.prototype such as "toString" or "constructor".
import { assertStrictEquals } from "jsr:@std/assert@1";
import { compositionById, isCompositionId } from "./compositions.ts";
import type { CompositionId } from "./compositions-catalog.ts";

const INHERITED = ["toString", "constructor", "hasOwnProperty", "__proto__"];

Deno.test(
  "isCompositionId refuses names inherited from Object.prototype",
  () => {
    for (const name of INHERITED) {
      assertStrictEquals(isCompositionId(name), false);
    }
    assertStrictEquals(isCompositionId("flush"), true);
  },
);

Deno.test("compositionById falls back to flush for inherited names", () => {
  for (const name of INHERITED) {
    assertStrictEquals(compositionById(name as CompositionId).id, "flush");
  }
});
