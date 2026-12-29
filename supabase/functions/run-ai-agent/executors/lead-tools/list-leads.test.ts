import { assert, assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "../executor-client.test-fixture.ts";
import { executeListLeads } from "./list-leads.ts";

Deno.test(
  "lead listing with_recording joins only the caller's own recordings",
  async () => {
    const fixture = executorClient([[]]);
    await executeListLeads(
      { include_not_relevant: true, with_recording: true },
      fixture.context,
    );

    const query = new URL(fixture.calls[0].url).searchParams;
    assertEquals(query.get("tenant_id"), "in.(t1,shared)");
    assertEquals(query.get("recordings.tenant_id"), "eq.t1");
    assert(query.get("select")?.includes("recordings:zoom_recordings!inner("));
  },
);
