import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import type { ToolExecutionContext } from "../../tool-context.ts";
import { clientRecordRoute } from "../../tool-execution/client-record-route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "../executor-client.test-fixture.ts";
import { requestAssignment } from "./request-access.ts";

const NEW = { name: "New", phone: "0501234567" };

/** Asks through fakes; `users` are the profiles that hold the caller's card. */
async function ask(
  caller: Partial<ToolExecutionContext>,
  users: Array<string> = [],
) {
  const { calls, context } = executorClient(
    (request) =>
      request.url.includes("/profiles")
        ? users.map((id) => ({ id }))
        : Response.json({ outcome: "already_pending", request_ids: [] }),
    200,
    { ...caller, name: "create_client" },
  );
  const result = await requestAssignment(NEW, context, () => context.supabase);
  const asked = calls
    .filter((call) => call.url.includes("rpc/request_client_access"))
    .map((call) => call.body);
  return { result, asked };
}

describe("create_client with request_assignment", () => {
  it("asks for the signed-in person and opens nothing", async () => {
    const { result, asked } = await ask({
      surface: "app",
      humanRequesterUserId: "user-1",
    });

    assertEquals(result.created, false);
    assertEquals(result.assignment_request, "already_pending");
    assertEquals(asked, [
      {
        p_tenant_id: "t1",
        p_user_id: "user-1",
        p_name: "New",
        p_phone: "0501234567",
      },
    ]);
  });

  it("asks on WhatsApp for the person the phone matched", async () => {
    const { asked } = await ask(
      {
        surface: "whatsapp",
        callerCampaignerId: "camp1",
        humanRequesterUserId: "line-owner",
      },
      ["user-2"],
    );

    assertEquals(
      asked.map((body) => (body as { p_user_id: string }).p_user_id),
      ["user-2"],
    );
  });

  it("asks for nobody when the WhatsApp caller is unknown", async () => {
    const { result, asked } = await ask({
      surface: "whatsapp",
      humanRequesterUserId: "line-owner",
    });

    assertEquals(result.assignment_request, "not_assignable");
    assertEquals(asked, []);
  });

  it("is reached through the tool, before any client is opened", async () => {
    const { calls, context } = executorClient([], 200, {
      ...MANAGER_SCOPE,
      surface: "whatsapp",
      name: "create_client",
    });

    const result = await clientRecordRoute(
      { ...NEW, request_assignment: true },
      context,
    );

    assertEquals(
      (result as { assignment_request: string }).assignment_request,
      "not_assignable",
    );
    assertEquals(calls, []);
  });
});
