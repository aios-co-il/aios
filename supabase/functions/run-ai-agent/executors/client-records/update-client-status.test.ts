import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { ZodError } from "npm:zod@3.25.76";
import { clientRecordRoute } from "../../tool-execution/client-record-route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "../executor-client.test-fixture.ts";

describe("update_client_status route", () => {
  it("rejects omitted status before any database work", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_client_status",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          clientRecordRoute({ client_id: "client-1" }, fixture.context),
        ),
      ZodError,
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("rejects null status before any database work", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_client_status",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          clientRecordRoute(
            { client_id: "client-1", status: null },
            fixture.context,
          ),
        ),
      ZodError,
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("rejects empty status before any database work", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_client_status",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          clientRecordRoute(
            { client_id: "client-1", status: "" },
            fixture.context,
          ),
        ),
      ZodError,
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("updates client status when a valid enum value is provided", async () => {
    const fixture = executorClient(
      [{ id: "client-1", name: "Acme", status: "paused" }],
      200,
      {
        ...MANAGER_SCOPE,
        name: "update_client_status",
      },
    );

    const result = await clientRecordRoute(
      { client_id: "client-1", status: "paused" },
      fixture.context,
    );

    assertEquals(result, { id: "client-1", name: "Acme", status: "paused" });
    assertEquals(
      fixture.calls.map((call) => call.method),
      ["PATCH"],
    );
    assertEquals(fixture.calls[0].body, { status: "paused" });
  });
});
