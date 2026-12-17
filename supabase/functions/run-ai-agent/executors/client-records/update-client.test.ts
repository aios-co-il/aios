import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { clientRecordRoute } from "../../tool-execution/client-record-route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "../executor-client.test-fixture.ts";

describe("update_client route", () => {
  it("clears end_date when null is provided", async () => {
    const fixture = executorClient(
      [{ id: "client-1", name: "Exsitu", status: "active" }],
      200,
      {
        ...MANAGER_SCOPE,
        name: "update_client",
      },
    );

    await clientRecordRoute(
      { client_id: "client-1", end_date: null },
      fixture.context,
    );

    assertEquals(fixture.calls.length, 1);
    const patch = fixture.calls[0]?.body as {
      end_date?: string | null;
    };
    assertEquals(patch.end_date, null);
  });

  it("clears end_date when an empty string is provided", async () => {
    const fixture = executorClient(
      [{ id: "client-1", name: "Exsitu", status: "active" }],
      200,
      {
        ...MANAGER_SCOPE,
        name: "update_client",
      },
    );

    await clientRecordRoute(
      { client_id: "client-1", end_date: "" },
      fixture.context,
    );

    const patch = fixture.calls[0]?.body as {
      end_date?: string | null;
    };
    assertEquals(patch.end_date, null);
  });
});
