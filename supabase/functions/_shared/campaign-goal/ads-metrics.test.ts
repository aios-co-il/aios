import { assertStrictEquals } from "jsr:@std/assert@1";

import { roasOf } from "./ads-metrics.ts";

Deno.test("roasOf", async (t) => {
  await t.step("purchases without revenue are unmeasured, not ROAS 0", () => {
    assertStrictEquals(roasOf(500, 0, 4), null);
  });

  await t.step("no spend has no ROAS", () => {
    assertStrictEquals(roasOf(0, 300, 2), null);
  });

  await t.step("revenue over spend; no purchases and no revenue is 0", () => {
    assertStrictEquals(roasOf(200, 500, 3), 2.5);
    assertStrictEquals(roasOf(200, 0, 0), 0);
  });
});
