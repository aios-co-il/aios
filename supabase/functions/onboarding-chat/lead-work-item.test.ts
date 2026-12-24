import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { openLeadWorkItem } from "./lead-work-item.ts";
import type { OnboardingLink } from "./store.ts";

const LEAD_LINK: OnboardingLink = {
  id: "link-1",
  tenantId: "org-1",
  clientId: null,
  leadId: "lead-1",
  status: "open",
  expired: false,
  answers: {},
  known: { name: "דנה", business: "סטודיו דנה" },
  questionSet: {},
  createdBy: "user-1",
};

/** What the fake database saw: inserted work items and link updates with their filters. */
interface Seen {
  inserts: Array<Record<string, unknown>>;
  updates: Array<{ row: unknown; filters: Array<string> }>;
}

/** A database whose work-item insert returns `item-1` (fails when `fail`), and whose link update fails when `linkFails`. */
function fakeDb(seen: Seen, fail = false, linkFails = false): DbClient {
  function from(table: string) {
    if (table === "marketing_work_items") {
      return {
        insert: (row: Record<string, unknown>) => {
          seen.inserts.push(row);
          return {
            select: () => ({
              single: () =>
                Promise.resolve(
                  fail
                    ? { data: null, error: { message: "boom" } }
                    : { data: { id: "item-1" }, error: null },
                ),
            }),
          };
        },
      };
    }
    return {
      update: (row: unknown) => {
        const filters: Array<string> = [];
        seen.updates.push({ row, filters });
        const chain = {
          eq: (column: string, value: string) => {
            filters.push(`${column}=${value}`);
            return chain;
          },
          then: (resolve: (v: unknown) => void) =>
            resolve({ error: linkFails ? { message: "nope" } : null }),
        };
        return chain;
      },
    };
  }
  return { from } as unknown as DbClient;
}

Deno.test(
  "a lead's finished onboarding opens an org-wide work item with the lead's id",
  async () => {
    const seen: Seen = { inserts: [], updates: [] };
    await openLeadWorkItem(fakeDb(seen), LEAD_LINK, "תשובות");
    const row = seen.inserts[0];
    assertEquals(row.tenant_id, "org-1");
    assertEquals(row.client_id, null);
    assertEquals(row.title, "תוכנית שיווק מאונבורדינג · סטודיו דנה");
    const payload = row.payload as Record<string, unknown>;
    assertEquals(payload.lead_id, "lead-1");
    assertEquals(payload.brief_text, "תשובות");
    assertEquals(seen.updates[0].row, { work_item_id: "item-1" });
    assertEquals(seen.updates[0].filters, ["tenant_id=org-1", "id=link-1"]);
  },
);

Deno.test("a failed work-item insert leaves the link alone", async () => {
  const seen: Seen = { inserts: [], updates: [] };
  await openLeadWorkItem(fakeDb(seen, true), LEAD_LINK, "תשובות");
  assertEquals(seen.updates.length, 0);
});

Deno.test("a failed link update is logged and does not throw", async () => {
  const seen: Seen = { inserts: [], updates: [] };
  const logged: Array<string> = [];
  const original = console.error;
  console.error = (message: string) => logged.push(message);
  try {
    await openLeadWorkItem(fakeDb(seen, false, true), LEAD_LINK, "תשובות");
  } finally {
    console.error = original;
  }
  assertEquals(seen.inserts.length, 1);
  assertEquals(logged, [
    "onboarding-chat lead work item item-1 not linked: nope",
  ]);
});
