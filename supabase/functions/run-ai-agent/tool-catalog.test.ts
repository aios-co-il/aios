import { assertEquals } from "jsr:@std/assert@1";
import { ALL_TOOLS } from "./tool-catalog.ts";
import { WORKSHOP_TOOLS } from "../_shared/workshop-tools.ts";
import { leadCreationTools, leadMutationTools } from "./lead-tool-schemas.ts";
import { seoTools } from "./tool-schemas/seo.ts";
import { seoActionTools } from "./tool-schemas/seo-actions.ts";
import { siteTools } from "./tool-schemas/site.ts";

Deno.test(
  "catalog preserves every schema and its develop ordering",
  async () => {
    assertEquals(ALL_TOOLS.length, 264);
    // Captured from the original develop catalog before extraction (2fe5ef954), then recaptured
    // when the landing page kind added its two tools and its kind to workshop_start_project
    // (AIO-607), then workshop_import_landing_page, when workshop_import_file let a direct
    // brain put its files on the board, when the five read-only SEO tools joined before the
    // workshop tail, when the five approval-gated SEO actions followed them, when
    // create_agent_task said its repeating schedules are read in Israel time, and when
    // list_updates said it returns the names of the files attached to each entry, and when the
    // thirteen site tools (docs/site-cms-plan.md §3.7) joined after the SEO actions.
    // Includes descriptions, parameters, required fields, and object-key ordering.
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(ALL_TOOLS)),
    );
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    assertEquals(
      hex,
      "375aa7597b4f3ca2d97026f6c92219c47aa43a9649efe65133246a1cff45173d",
    );
  },
);

Deno.test("catalog retains lead slots and the workshop tail", () => {
  assertEquals(ALL_TOOLS.slice(0, leadCreationTools.length), leadCreationTools);
  const leadIndex = ALL_TOOLS.findIndex((tool) => tool.name === "update_lead");
  assertEquals(ALL_TOOLS[leadIndex - 1].name, "set_campaign_table_active");
  assertEquals(ALL_TOOLS.slice(leadIndex, leadIndex + 2), leadMutationTools);
  assertEquals(ALL_TOOLS[leadIndex + 2].name, "update_task");
  assertEquals(ALL_TOOLS.slice(-WORKSHOP_TOOLS.length), WORKSHOP_TOOLS);
  const siteEnd = ALL_TOOLS.length - WORKSHOP_TOOLS.length;
  assertEquals(ALL_TOOLS.slice(siteEnd - siteTools.length, siteEnd), siteTools);
  const seoEnd = siteEnd - siteTools.length;
  const seo = [...seoTools, ...seoActionTools];
  assertEquals(ALL_TOOLS.slice(seoEnd - seo.length, seoEnd), seo);
});
