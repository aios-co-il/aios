// Characterization of send-manus-wa-message's request checks: the caller,
// the body, how the tenant and group are found and who may send for the
// tenant. Each response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  GROUP,
  LEAD,
  MEMBER,
  OTHER_TENANT,
  send,
  SERVICE_KEY,
  SIGNED_IN,
  superAdmin,
  TENANT,
  tenantOf,
  USER,
  userSend,
  type Run,
} from "./recorded.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const SERVICE = `Bearer ${SERVICE_KEY}`;

const SCENARIOS: Array<[string, () => Promise<Run>]> = [
  ["answers the preflight", () => send([], { method: "OPTIONS" })],
  ["refuses a call without a token", () => send([], { auth: null })],
  [
    "refuses a token the auth server rejects",
    () => send([external("/auth/v1/user", new Status(401))]),
  ],
  [
    "asks a service call for its sender",
    () => send([], { auth: SERVICE, body: { tenantId: TENANT, message: "x" } }),
  ],
  [
    "asks for a message",
    () => send(userSend(), { body: { tenantId: TENANT, phoneNumber: "050" } }),
  ],
  [
    "answers a body that is not JSON with 500",
    () => send(userSend(), { body: "{" }),
  ],
  [
    "finds the tenant of a client",
    () =>
      send(userSend(tenantOf("clients", { tenant_id: TENANT })), {
        body: { clientId: CLIENT, phoneNumber: "0501234567", message: "שלום" },
      }),
  ],
  [
    "finds the tenant of a lead",
    () =>
      send(userSend(tenantOf("leads", { tenant_id: TENANT })), {
        body: { leadId: LEAD, phoneNumber: "0501234567", message: "שלום" },
      }),
  ],
  [
    "finds the tenant and chat of a group",
    () =>
      send(
        userSend(
          tenantOf("whatsapp_groups", {
            tenant_id: TENANT,
            group_chat_id: "120363000000000001@g.us",
          }),
        ),
        { body: { groupId: GROUP, message: "שלום" } },
      ),
  ],
  [
    "keeps the named tenant over the group's",
    () =>
      send(
        userSend(
          tenantOf("whatsapp_groups", {
            tenant_id: OTHER_TENANT,
            group_chat_id: "120363000000000002@g.us",
          }),
        ),
        { body: { tenantId: TENANT, groupId: GROUP, message: "שלום" } },
      ),
  ],
  [
    "answers a group without a chat id",
    () =>
      send(userSend(tenantOf("whatsapp_groups", { tenant_id: TENANT })), {
        body: { groupId: GROUP, message: "שלום" },
      }),
  ],
  [
    "falls back to the user's active tenant",
    () =>
      send(userSend(tenantOf("user_active_tenant", { tenant_id: TENANT })), {
        body: { phoneNumber: "0501234567", message: "שלום" },
      }),
  ],
  [
    "answers 403 when no tenant is found",
    () =>
      send(userSend(), {
        body: { phoneNumber: "0501234567", message: "שלום" },
      }),
  ],
  [
    "refuses a user outside the tenant",
    () => send(userSend(rest("GET", "tenant_users", []))),
  ],
  [
    "lets a super admin outside the tenant send",
    () => send(userSend(rest("GET", "tenant_users", []), superAdmin(true))),
  ],
  [
    "answers a failed membership lookup with 500",
    () => send(userSend(rest("GET", "tenant_users", new Status(500)))),
  ],
  [
    "sends for a service call as its sender",
    () =>
      send(userSend(), {
        auth: SERVICE,
        body: {
          tenantId: TENANT,
          senderUserId: USER,
          phoneNumber: "0501234567",
          message: "שלום",
          sendKind: "report",
          sendRef: "ref-1",
        },
      }),
  ],
  [
    "refuses a service call whose sender is outside the tenant",
    () =>
      send([rest("GET", "tenant_users", []), superAdmin(false)], {
        auth: SERVICE,
        body: {
          tenantId: TENANT,
          senderUserId: USER,
          phoneNumber: "0501234567",
          message: "שלום",
        },
      }),
  ],
  ["signs a user in only once", () => send([SIGNED_IN, MEMBER, ...userSend()])],
];

Deno.test("send-manus-wa-message request", async (t) => {
  for (const [name, run] of SCENARIOS) {
    await t.step(name, async (step) => {
      await assertSnapshot(step, await run());
    });
  }
});
