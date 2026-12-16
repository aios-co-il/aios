import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { ZodError } from "npm:zod@3.25.76";
import { executeTool } from "../tool-execution/execute.ts";
import { onboardingRoutes } from "../tool-execution/routes/onboarding.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";

describe("update_onboarding_status route", () => {
  it("rejects omitted status before any database work", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_onboarding_status",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          onboardingRoutes.update_onboarding_status(
            { onboarding_id: "onboarding-1" },
            fixture.context,
            executeTool,
          ),
        ),
      ZodError,
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("rejects null status before any database work", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_onboarding_status",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          onboardingRoutes.update_onboarding_status(
            { onboarding_id: "onboarding-1", status: null },
            fixture.context,
            executeTool,
          ),
        ),
      ZodError,
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("rejects false status before any database work", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_onboarding_status",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          onboardingRoutes.update_onboarding_status(
            { onboarding_id: "onboarding-1", status: false },
            fixture.context,
            executeTool,
          ),
        ),
      ZodError,
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("rejects empty status before any database work", async () => {
    const fixture = executorClient([], 200, {
      ...MANAGER_SCOPE,
      name: "update_onboarding_status",
    });

    await assertRejects(
      () =>
        Promise.resolve(
          onboardingRoutes.update_onboarding_status(
            { onboarding_id: "onboarding-1", status: "" },
            fixture.context,
            executeTool,
          ),
        ),
      ZodError,
    );

    assertEquals(fixture.calls.length, 0);
  });

  it("updates onboarding status when a valid enum value is provided", async () => {
    const fixture = executorClient(
      [{ id: "onboarding-1", title: "Acme Launch", status: "campaign_live" }],
      200,
      {
        ...MANAGER_SCOPE,
        name: "update_onboarding_status",
      },
    );

    const result = await onboardingRoutes.update_onboarding_status(
      { onboarding_id: "onboarding-1", status: "campaign_live" },
      fixture.context,
      executeTool,
    );

    assertEquals(result, {
      id: "onboarding-1",
      title: "Acme Launch",
      status: "campaign_live",
    });
    assertEquals(
      fixture.calls.map((call) => call.method),
      ["PATCH"],
    );
    assertEquals(fixture.calls[0].body, { status: "campaign_live" });
  });
});
