import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  recordNetwork,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { tenantSlugOf } from "./tenant-slug.ts";

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");

/** Reads the slug of t1 with the tenants table answering `rows`. */
async function slugWith(rows: Array<Record<string, unknown>>) {
  const network = recordNetwork([rest("GET", "tenants", rows)]);
  try {
    return await tenantSlugOf(serviceClient(), "t1");
  } finally {
    network.restore();
  }
}

describe("tenantSlugOf", () => {
  it("returns the broadcast tenant's slug", async () => {
    assertEquals(await slugWith([{ slug: "pdpsagot" }]), "pdpsagot");
  });

  it("refuses to build links without a slug", async () => {
    await assertRejects(() => slugWith([{ slug: null }]), Error, "has no slug");
  });
});
