import { assertEquals } from "jsr:@std/assert@1";
import { organicFromTracked } from "./organic.ts";

Deno.test(
  "tracked fallback normalizes numeric text in the stored organic row",
  () => {
    const [row] = organicFromTracked([
      { keyword: "dentist", volume: "120", kd: "4.5", cpc: "2" },
    ]);
    assertEquals(
      { volume: row.volume, kd: row.kd, cpc: row.cpc },
      { volume: 120, kd: 4.5, cpc: 2 },
    );
  },
);

Deno.test("tracked fallback retains unavailable metrics as null", () => {
  const [row] = organicFromTracked([{ keyword: "dentist", volume: null }]);
  assertEquals(
    { volume: row.volume, kd: row.kd, cpc: row.cpc },
    { volume: null, kd: null, cpc: null },
  );
});
