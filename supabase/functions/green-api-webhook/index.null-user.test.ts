// Integration tests for a Green API line without a user_id (user_id: null).
// Verifies PostgREST receives connection_user_id=is.null instead of eq.null,
// and user-scoped tables with NOT NULL user columns are skipped cleanly.
import { assert, assertEquals } from "jsr:@std/assert@1";

import {
  CONTACT_WID,
  GROUP,
  GROUP_JID,
  INSTANCE,
  TENANT,
  TEXT,
  message,
  run,
  statusCall,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const NULL_USER_LINE = {
  id: "88888888-8888-4888-8888-888888888888",
  tenant_id: TENANT,
  user_id: null,
  settings: { carmen_role: "none", phone_number: "972500000001" },
  instance_id: INSTANCE,
  api_key: "line-api-token",
};

function nullUserRoutes(extra: Array<Route> = []): Array<Route> {
  return [
    rest("GET", "tenant_integrations", [NULL_USER_LINE], (c) =>
      c.url.includes("instance_id=eq."),
    ),
    ...extra,
  ];
}

function assertNoNullEqFilters(calls: Array<Call>): void {
  const bad = calls.filter((c) => c.url.includes("=eq.null"));
  assertEquals(
    bad.map((c) => c.url),
    [],
    "expected no PostgREST =eq.null filters",
  );
}

Deno.test("green-api-webhook line without user_id", async (t) => {
  await t.step("stores an incoming private message using is.null", async () => {
    const result = await run(
      message("incomingMessageReceived", CONTACT_WID, TEXT),
      nullUserRoutes(),
    );

    assertEquals(result.status, 200);
    assertNoNullEqFilters(result.calls);

    const dupCheck = result.calls.find(
      (c) => c.method === "GET" && c.url.includes("/rest/v1/chat_messages?"),
    );
    assert(dupCheck?.url.includes("connection_user_id=is.null"));

    assertEquals(
      result.calls.filter((c) => c.url.includes("/rest/v1/profiles")).length,
      0,
    );
    assertEquals(
      result.calls.filter((c) => c.url.includes("/rest/v1/blocked_contacts"))
        .length,
      0,
    );
    assertEquals(
      result.calls.filter(
        (c) =>
          c.method === "POST" && c.url.includes("/rest/v1/chat_contact_tags"),
      ).length,
      0,
    );
    assertEquals(
      result.calls.filter((c) => c.url.includes("/rest/v1/team_messages"))
        .length,
      0,
    );
  });

  await t.step("stores an incoming group message using is.null", async () => {
    const result = await run(
      message("incomingMessageReceived", GROUP_JID, TEXT),
      nullUserRoutes([
        rest("GET", "whatsapp_groups", [{ id: GROUP, is_blocked: false }]),
      ]),
    );

    assertEquals(result.status, 200);
    assertNoNullEqFilters(result.calls);

    const dupCheck = result.calls.find(
      (c) => c.method === "GET" && c.url.includes("/rest/v1/chat_messages?"),
    );
    assert(dupCheck?.url.includes("connection_user_id=is.null"));
    assertEquals(
      result.calls.filter((c) => c.url.includes("/rest/v1/blocked_contacts"))
        .length,
      0,
    );
    assertEquals(
      result.calls.filter(
        (c) =>
          c.method === "POST" && c.url.includes("/rest/v1/chat_contact_tags"),
      ).length,
      0,
    );
  });

  await t.step(
    "checks outgoingMessageStatus duplicates using is.null",
    async () => {
      const result = await run(
        statusCall("outgoingMessageStatus", CONTACT_WID, {
          sendByApi: false,
          idMessage: "BAE5STAT_NULL_USER",
        }),
        nullUserRoutes([
          external("/getMessage/", {
            typeMessage: "extendedTextMessage",
            extendedTextMessageData: { text: "נשלח מהטלפון" },
          }),
          external("/getContactInfo/", { name: "Dana Phone" }),
        ]),
      );

      assertEquals(result.status, 200);
      assertNoNullEqFilters(result.calls);

      const dupCheck = result.calls.find(
        (c) => c.method === "GET" && c.url.includes("/rest/v1/chat_messages?"),
      );
      assert(dupCheck?.url.includes("connection_user_id=is.null"));
      assertEquals(
        result.calls.filter((c) => c.url.includes("/rest/v1/blocked_contacts"))
          .length,
        0,
      );
    },
  );

  await t.step("syncs read receipts using is.null", async () => {
    const result = await run(
      statusCall("incomingMessageStatus", CONTACT_WID, { status: "read" }),
      nullUserRoutes(),
    );

    assertEquals(result.status, 200);
    assertNoNullEqFilters(result.calls);

    const readUpdate = result.calls.find(
      (c) => c.method === "PATCH" && c.url.includes("/rest/v1/chat_messages?"),
    );
    assert(readUpdate?.url.includes("connection_user_id=is.null"));
  });
});
