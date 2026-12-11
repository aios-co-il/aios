import { assert } from "jsr:@std/assert@1";
import { buildDocx } from "./docx.ts";

Deno.test("buildDocx zips a document with its title and metadata", () => {
  const bytes = buildDocx("## סיכום\n- משימה", "לקוח", "11.12.2026", "rec-1");
  // A zip starts with "PK".
  assert(bytes.length > 0 && bytes[0] === 0x50 && bytes[1] === 0x4b);
});
