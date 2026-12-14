import { assertStrictEquals } from "jsr:@std/assert@1";
import { crmRecordDay } from "./list-facebook-campaigns.ts";

Deno.test("crmRecordDay keeps string dates and drops non-string ones", () => {
  assertStrictEquals(
    crmRecordDay({ date: "2026-10-01", spend: 3 }),
    "2026-10-01",
  );
  for (const data of [
    { date: "" },
    { date: 20261001 },
    { date: null },
    { spend: 3 },
    ["2026-10-01"],
    "2026-10-01",
    null,
  ]) {
    assertStrictEquals(crmRecordDay(data), null);
  }
});
