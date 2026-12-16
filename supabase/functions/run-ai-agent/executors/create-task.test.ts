import { bindToolRoute } from "../tool-execution/route.ts";
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executeCreateTask, pickCampaignerAgency } from "./create-task.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

const USER = "22222222-2222-4222-8222-222222222222";

describe("executeCreateTask", () => {
  it("task creation preserves client agency, explicit assignment, and attribution", async () => {
    const fixture = executorClient(
      [
        { id: "explicit-campaigner" },
        { agency_id: "client-agency" },
        { id: "task", title: "Follow up", status: "open" },
      ],
      200,
      {
        userId: USER,
        actorUserId: USER,
        callerCampaignerId: "caller-campaigner",
      },
    );
    const result = await executeCreateTask(
      {
        title: "Follow up",
        campaigner_id: "explicit-campaigner",
        client_id: "client",
      },
      fixture.context,
    );
    assertEquals(result, {
      task_id: "task",
      title: "Follow up",
      status: "open",
    });
    assertEquals(
      fixture.calls.map((call) => [call.method, new URL(call.url).pathname]),
      [
        ["GET", "/rest/v1/campaigners"],
        ["GET", "/rest/v1/clients"],
        ["POST", "/rest/v1/tasks"],
      ],
    );
    assertEquals(
      new URL(fixture.calls[0].url).searchParams.get("tenant_id"),
      "in.(t1,shared)",
    );
    assertEquals(
      new URL(fixture.calls[1].url).searchParams.get("tenant_id"),
      "in.(t1,shared)",
    );
    assertEquals(fixture.calls[2].body, {
      title: "Follow up",
      agency_id: "client-agency",
      campaigner_id: "explicit-campaigner",
      tenant_id: "t1",
      priority: 5,
      status: "open",
      task_type: "other",
      client_id: "client",
      lead_id: null,
      duration_minutes: null,
      created_by: USER,
    });
  });

  it("rejects a client_id from another tenant before inserting", async () => {
    const fixture = executorClient([null], 200, {
      callerCampaignerId: "caller-campaigner",
    });

    await assertRejects(
      () =>
        executeCreateTask(
          { title: "Follow up", client_id: "other-tenant-client" },
          fixture.context,
        ),
      Error,
      "Client not found in accessible tenants",
    );

    assertEquals(
      fixture.calls.map((call) => [call.method, new URL(call.url).pathname]),
      [["GET", "/rest/v1/clients"]],
    );
    assertEquals(
      new URL(fixture.calls[0].url).searchParams.get("tenant_id"),
      "in.(t1,shared)",
    );
  });

  it("rejects a lead_id or campaigner_id from another tenant before inserting", async () => {
    const leadFixture = executorClient([null], 200, {
      callerCampaignerId: "caller-campaigner",
    });

    await assertRejects(
      () =>
        executeCreateTask(
          { title: "Follow up", lead_id: "other-tenant-lead" },
          leadFixture.context,
        ),
      Error,
      "Lead not found in accessible tenants",
    );

    assertEquals(
      leadFixture.calls.map((call) => [
        call.method,
        new URL(call.url).pathname,
      ]),
      [["GET", "/rest/v1/leads"]],
    );

    const campaignerFixture = executorClient([null], 200);

    await assertRejects(
      () =>
        executeCreateTask(
          { title: "Follow up", campaigner_id: "other-tenant-campaigner" },
          campaignerFixture.context,
        ),
      Error,
      "Campaigner not found in accessible tenants",
    );

    assertEquals(
      campaignerFixture.calls.map((call) => [
        call.method,
        new URL(call.url).pathname,
      ]),
      [["GET", "/rest/v1/campaigners"]],
    );
  });

  it("a task without a client goes to the campaigner's default agency", async () => {
    // Production, AIO-578: a personal task landed in "promo", one of the
    // owner's eight agencies, instead of the default MarketingCaptain.
    const fixture = executorClient(
      [
        [
          { agency_id: "promo", agencies: { is_default: false } },
          { agency_id: "marketing-captain", agencies: { is_default: true } },
        ],
        { id: "task", title: "Call Michael", status: "open" },
      ],
      200,
      {
        userId: USER,
        actorUserId: USER,
        callerCampaignerId: "caller-campaigner",
      },
    );
    await executeCreateTask({ title: "Call Michael" }, fixture.context);
    assertEquals(
      (fixture.calls[1].body as { agency_id: string }).agency_id,
      "marketing-captain",
    );
  });

  it("pickCampaignerAgency falls back to the first link, then to none", () => {
    assertEquals(
      pickCampaignerAgency([
        { agency_id: "a", agencies: { is_default: false } },
        { agency_id: "b", agencies: null },
      ]),
      "a",
    );
    assertEquals(pickCampaignerAgency([]), null);
    assertEquals(pickCampaignerAgency(null), null);
  });
});

Deno.test(
  "task input schema normalizes numeric title and quoted priority before insert",
  async () => {
    const fixture = executorClient(
      [{ agency_id: "agency" }, { id: "task", title: "7", status: "open" }],
      200,
      { callerCampaignerId: "campaigner" },
    );
    const route = bindToolRoute(executeCreateTask);

    await route(
      { title: 7, priority: "3", client_id: "client" },
      fixture.context,
      async () => undefined,
    );

    const payload = fixture.calls[1].body;
    assertEquals(payload, {
      title: "7",
      agency_id: "agency",
      campaigner_id: "campaigner",
      tenant_id: "t1",
      priority: 3,
      status: "open",
      task_type: "other",
      client_id: "client",
      lead_id: null,
      duration_minutes: null,
      created_by: null,
    });
  },
);

Deno.test(
  "a missing resolved agency fails before any task insert",
  async () => {
    const fixture = executorClient([[], null, null], 200, {
      callerCampaignerId: "campaigner",
    });

    await assertRejects(
      () => executeCreateTask({ title: "Task" }, fixture.context),
      Error,
      "tasks.agency_id is required",
    );

    assertEquals(
      fixture.calls.map((call) => call.method),
      ["GET", "GET", "GET"],
    );
  },
);

describe("task numeric defaults", () => {
  for (const priority of [undefined, "0", 0]) {
    it(`preserves ${JSON.stringify(priority)} through the creation route`, async () => {
      const fixture = executorClient(
        [
          { agency_id: "agency" },
          { id: "task", title: "Task", status: "open" },
        ],
        200,
        { callerCampaignerId: "campaigner" },
      );
      const route = bindToolRoute(executeCreateTask);

      await route(
        {
          title: "Task",
          client_id: "client",
          priority,
          duration_minutes: priority,
        },
        fixture.context,
        async () => undefined,
      );

      const body = fixture.calls.find((call) => call.method === "POST")?.body;
      assertEquals(
        body !== null && typeof body === "object" && "priority" in body
          ? body.priority
          : undefined,
        priority === undefined ? 5 : 0,
      );
      assertEquals(
        body !== null && typeof body === "object" && "duration_minutes" in body
          ? body.duration_minutes
          : undefined,
        priority === undefined ? null : 0,
      );
    });
  }
});
