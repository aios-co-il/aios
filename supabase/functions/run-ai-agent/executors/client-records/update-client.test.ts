import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { clientRecordRoute } from "../../tool-execution/client-record-route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "../executor-client.test-fixture.ts";

describe("update_client route", () => {
  it("clears end_date when null is provided", async () => {
    const fixture = executorClient(
      [
        { start_date: null, end_date: "2026-12-01" },
        { id: "client-1", name: "Exsitu", status: "active" },
      ],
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

    assertEquals(fixture.calls.length, 2);
    const patch = fixture.calls[1]?.body as {
      end_date?: string | null;
    };
    assertEquals(patch.end_date, null);
  });

  it("clears end_date when an empty string is provided", async () => {
    const fixture = executorClient(
      [
        { start_date: null, end_date: null },
        { id: "client-1", name: "Exsitu", status: "active" },
      ],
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

    const patch = fixture.calls[1]?.body as {
      end_date?: string | null;
    };
    assertEquals(patch.end_date, null);
  });

  it("rejects ambiguous date strings before any database work", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_client",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          clientRecordRoute(
            { client_id: "client-1", start_date: "01/02/2026" },
            fixture.context,
          ),
        ),
      Error,
      "YYYY-MM-DD",
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("rejects year-zero dates before Postgres", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_client",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          clientRecordRoute(
            { client_id: "client-1", start_date: "0000-01-01" },
            fixture.context,
          ),
        ),
      Error,
      "YYYY-MM-DD",
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("rejects end_date before the stored start_date", async () => {
    const fixture = executorClient(
      [{ start_date: "2026-03-01", end_date: null }],
      200,
      {
        ...MANAGER_SCOPE,
        name: "update_client",
      },
    );

    await assertRejects(
      () =>
        Promise.resolve(
          clientRecordRoute(
            { client_id: "client-1", end_date: "2026-02-01" },
            fixture.context,
          ),
        ),
      Error,
      "end_date must be on or after start_date",
    );

    assertEquals(fixture.calls.length, 1);
  });
});
