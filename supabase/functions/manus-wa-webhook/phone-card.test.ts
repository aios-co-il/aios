import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { phoneCard } from "./phone-card.ts";

const PHONE = "972500000009";

/** The card found for the phone; the fake ignores or(), so every row here has that phone. */
function cardIn(
  tables: Record<string, Array<Record<string, unknown>>>,
  failing: Record<string, string> = {},
) {
  const db = fakeSupabase(tables, { failing }) as unknown as DbClient;
  return phoneCard(db, "org", ["500000009", PHONE]);
}

describe("phoneCard", () => {
  const client = { id: "c1", tenant_id: "org", phone: PHONE };
  const lead = { id: "l1", tenant_id: "org", phone: "0500000009" };

  it("prefers the client, then the lead, of this org only", async () => {
    assertEquals(await cardIn({ clients: [client], leads: [lead] }), {
      clientId: "c1",
      leadId: null,
    });
    assertEquals(await cardIn({ leads: [lead] }), {
      clientId: null,
      leadId: "l1",
    });
    assertEquals(
      await cardIn({ clients: [{ ...client, tenant_id: "other" }] }),
      { clientId: null, leadId: null },
    );
  });

  it("still looks for a lead when the client lookup fails", async () => {
    assertEquals(await cardIn({ leads: [lead] }, { clients: "down" }), {
      clientId: null,
      leadId: "l1",
    });
  });
});
