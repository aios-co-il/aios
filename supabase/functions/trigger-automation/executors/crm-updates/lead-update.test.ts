// The add-lead-update step works only on a lead of the run's tenant: an id
// from another tenant answers "lead not found" and writes nothing.
import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import { executeAddLeadUpdate } from "./lead-update.ts";

const LEADS = [
  { id: "lead-a", tenant_id: "t-a", company_name: "Acme", phone: "050" },
  { id: "lead-b", tenant_id: "t-b", company_name: "Other", phone: "052" },
];

/** A client whose leads query honours every eq filter; logs writes. */
function client(writes: Array<unknown>) {
  return {
    from(table: string) {
      const filters: Array<[string, unknown]> = [];
      const chain: Record<string, unknown> = {
        select: () => chain,
        limit: () => chain,
        eq: (column: string, value: unknown) => {
          filters.push([column, value]);
          return chain;
        },
        insert: (row: unknown) => {
          writes.push({ table, row });
          return chain;
        },
      };
      function answer() {
        if (table === "leads") {
          const lead = LEADS.find((l) =>
            filters.every(([c, v]) => (l as Record<string, unknown>)[c] === v),
          );
          return { data: lead ?? null, error: null };
        }
        if (table === "user_roles") {
          return { data: { user_id: "owner-a" }, error: null };
        }
        if (table === "lead_updates") {
          return { data: { id: "upd-1" }, error: null };
        }
        return { data: { slug: "acme" }, error: null };
      }
      chain.single = () => Promise.resolve(answer());
      chain.maybeSingle = () => Promise.resolve(answer());
      return chain;
    },
  };
}

const config = { update_template: "Update for {{company_name}} {{phone}}" };

Deno.test("add-lead-update writes on a lead of the run's tenant", async () => {
  const writes: Array<unknown> = [];
  const result = await executeAddLeadUpdate(
    client(writes),
    config,
    { lead_id: "lead-a" },
    "t-a",
  );
  assertEquals(result.content, "Update for Acme 050");
  assertEquals(writes.length, 1);
});

Deno.test("add-lead-update refuses a lead of another tenant", async () => {
  const writes: Array<unknown> = [];
  await assertRejects(
    () =>
      executeAddLeadUpdate(
        client(writes),
        config,
        { lead_id: "lead-b" },
        "t-a",
      ),
    Error,
    "ליד לא נמצא",
  );
  assertEquals(writes, []);
});
