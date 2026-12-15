import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { leadPhoneCandidates, readSubscriberLead } from "./lead.ts";
import { hasLeadTag } from "./tag.ts";

Deno.test(
  "leadPhoneCandidates tries international, local and raw forms",
  () => {
    assertEquals(leadPhoneCandidates("050-999 (8888)"), [
      "+972509998888",
      "972509998888",
      "0509998888",
      "0509998888",
      "0509998888",
    ]);
  },
);

Deno.test("hasLeadTag treats an empty or none tag as no tag", () => {
  assertEquals(hasLeadTag("42"), true);
  assertEquals(hasLeadTag("none"), false);
  assertEquals(hasLeadTag(undefined), false);
});

Deno.test(
  "readSubscriberLead rejects a lead_id belonging to another tenant",
  async () => {
    const leads = [
      { id: "lead-b", tenant_id: "tenant-b", phone: "0501112222" },
    ];
    const supabase = {
      from() {
        const filters: Record<string, unknown> = {};
        const chain = {
          select() {
            return chain;
          },
          eq(column: string, value: unknown) {
            filters[column] = value;
            return chain;
          },
          single() {
            const match =
              leads.find((row) =>
                Object.entries(filters).every(
                  ([k, v]) => row[k as keyof typeof row] === v,
                ),
              ) ?? null;
            return Promise.resolve({ data: match, error: null });
          },
        };
        return chain;
      },
    };

    await assertRejects(() =>
      readSubscriberLead(supabase, { lead_id: "lead-b" }, "tenant-a"),
    );
  },
);
