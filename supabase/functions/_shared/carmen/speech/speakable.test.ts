import { assertEquals } from "jsr:@std/assert@1";
import { fakeTables } from "../test-tables.ts";
import { speakable, type SpeakingOrg } from "./speakable.ts";

const tables = {
  carmen_pronunciations: [
    { tenant_id: "t1", term: "אקמה", spoken: "אַקְמֶה", updated_at: "1" },
    { tenant_id: "t2", term: "בטא", spoken: "בֶּטָא", updated_at: "1" },
  ],
};
const org: SpeakingOrg = {
  // @ts-expect-error: fakeTables stands in for the service-role client
  db: () => fakeTables(tables),
  tenantId: "t1",
};

Deno.test(
  "speakable uses the words, and only the org's own pronunciations",
  async () => {
    assertEquals(
      await speakable("אקמה ובטא: 3 משימות", org),
      "אַקְמֶה ובטא: שלוש משימות",
    );
    assertEquals(await speakable("אקמה: 3 משימות"), "אקמה: שלוש משימות");
  },
);

Deno.test("speakable keeps going without a dictionary or words", async () => {
  const broken: SpeakingOrg = {
    db: () => {
      throw new Error("no database");
    },
    tenantId: "t1",
  };

  assertEquals(await speakable("3 ימים", broken), "שלושה ימים");
  assertEquals(await speakable("👍"), "👍");
});
