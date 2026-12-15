import { assertEquals } from "jsr:@std/assert@1";
import { standardIntentLeads } from "./intentLeads.ts";

Deno.test("standardIntentLeads", async (t) => {
  await t.step("counts an event once across its names", () => {
    const counts: Record<string, number> = {
      complete_registration: 15,
      "offsite_conversion.fb_pixel_complete_registration": 15,
      omni_complete_registration: 14,
    };
    assertEquals(
      standardIntentLeads((type) => counts[type] ?? 0),
      15,
    );
  });

  await t.step("adds different events", () => {
    const counts: Record<string, number> = {
      omni_complete_registration: 4,
      contact: 2,
      "offsite_conversion.fb_pixel_contact": 1,
    };
    assertEquals(
      standardIntentLeads((type) => counts[type] ?? 0),
      6,
    );
  });
});
