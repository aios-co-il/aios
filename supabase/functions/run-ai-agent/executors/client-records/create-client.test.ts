import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { clientRecordRoute } from "../../tool-execution/client-record-route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "../executor-client.test-fixture.ts";

const ROW = { id: "client-1", name: "New", status: "active" };

describe("create_client route", () => {
  it("opens under the organization's default agency when none is asked for", async () => {
    const fixture = executorClient(["agency-home", ROW], 200, {
      ...MANAGER_SCOPE,
      name: "create_client",
    });

    await clientRecordRoute({ name: "New" }, fixture.context);

    const [lookup, insert] = fixture.calls;
    assertEquals(
      new URL(lookup.url).pathname,
      "/rest/v1/rpc/get_tenant_home_agency_id",
    );
    // Only the client's own organization, not every organization the caller reaches.
    assertEquals(lookup.body, { _tenant_id: "t1" });
    assertEquals(
      (insert.body as { agency_id: string }).agency_id,
      "agency-home",
    );
  });

  it("keeps the agency that was asked for", async () => {
    const fixture = executorClient([ROW], 200, {
      ...MANAGER_SCOPE,
      name: "create_client",
    });

    await clientRecordRoute(
      { name: "New", agency_id: "agency-2" },
      fixture.context,
    );

    assertEquals(fixture.calls.length, 1);
    const body = fixture.calls[0].body as { agency_id: string };
    assertEquals(body.agency_id, "agency-2");
  });

  it("creates nothing when the organization has no agency", async () => {
    const fixture = executorClient([null], 200, {
      ...MANAGER_SCOPE,
      name: "create_client",
    });

    await assertRejects(
      async () => await clientRecordRoute({ name: "New" }, fixture.context),
      Error,
      "agency_id is required",
    );
    assertEquals(fixture.calls.length, 1);
  });
});
