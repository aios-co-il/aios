// Characterization of send-manus-wa-message's line choice and address:
// which line and gateway it uses, the address it builds, the client send
// guard, staging safe mode and the chat history row. Each response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  GROUP,
  LEAD,
  manusLine,
  OTHER_TENANT,
  OWNER,
  recipient,
  send,
  superAdmin,
  SERVICE_KEY,
  TENANT,
  tenantOf,
  USER,
  userSend,
  type Run,
} from "./recorded.test-fixture.ts";
import {
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const NAMED = { integrationId: "line-1" };

/** A user's body to a phone in the tenant, with extra fields. */
function to(phoneNumber: string, extra: Record<string, unknown> = {}) {
  return { body: { tenantId: TENANT, phoneNumber, message: "שלום", ...extra } };
}

const SERVICE_SEND = {
  auth: `Bearer ${SERVICE_KEY}`,
  body: {
    tenantId: TENANT,
    senderUserId: USER,
    phoneNumber: "0501234567",
    message: "שלום",
  },
};

const SCENARIOS: Array<[string, () => Promise<Run>]> = [
  ["sends a text to a local number", () => send(userSend(), to("050-1234567"))],
  [
    "keeps a number with a country code",
    () => send(userSend(), to("+44 7700 900123")),
  ],
  [
    "uses the line's country code",
    () =>
      send(
        userSend(
          manusLine({ settings: { instance_id: "i", country_code: "1" } }),
        ),
        to("2025550123"),
      ),
  ],
  [
    "ignores a country code that is not digits",
    () =>
      send(
        userSend(
          manusLine({
            settings: { instance_id: "i", default_country_code: "x" },
          }),
        ),
        to("0501234567"),
      ),
  ],
  [
    "sends through the line's own gateway",
    () =>
      send(
        userSend(
          manusLine({
            settings: { instance_id: "i", gateway_url: "https://gw.test/" },
          }),
        ),
        to("0501234567"),
      ),
  ],
  [
    "sends a group message to the group chat",
    () =>
      send(
        userSend(
          tenantOf("whatsapp_groups", {
            tenant_id: TENANT,
            group_chat_id: "120363000000000001@g.us",
          }),
        ),
        { body: { tenantId: TENANT, groupId: GROUP, message: "שלום" } },
      ),
  ],
  [
    "stores the client and lead of a send",
    () =>
      send(
        userSend(),
        to("0501234567", { clientId: CLIENT, leadId: LEAD, sendKind: "chat" }),
      ),
  ],
  [
    "answers a user with no line",
    () => send(userSend(rest("GET", "tenant_integrations", []))),
  ],
  [
    "answers a line without an instance id",
    () => send(userSend(manusLine({ settings: {} }))),
  ],
  [
    "answers a line without a key",
    () => send(userSend(manusLine({ api_key: null }))),
  ],
  [
    "uses a named line the user may send on",
    () =>
      send(
        userSend(rest("POST", "rpc/report_whatsapp_sender_usable", true)),
        to("0501234567", NAMED),
      ),
  ],
  [
    "refuses a named line the user may not send on",
    () =>
      send(
        userSend(rest("POST", "rpc/report_whatsapp_sender_usable", false)),
        to("0501234567", NAMED),
      ),
  ],
  [
    "lets a super admin use another tenant's named line",
    () =>
      send(
        userSend(
          rest("GET", "tenant_users", []),
          superAdmin(true),
          manusLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest("POST", "rpc/report_whatsapp_sender_usable", true),
          rest("POST", "rpc/tenant_can_use_integration", false),
        ),
        to("0501234567", NAMED),
      ),
  ],
  [
    "refuses a service group send to a client group without proof",
    () =>
      send(
        userSend(
          tenantOf("whatsapp_groups", {
            tenant_id: TENANT,
            group_chat_id: "120363000000000001@g.us",
          }),
          recipient("client", [CLIENT]),
        ),
        {
          ...SERVICE_SEND,
          body: {
            tenantId: TENANT,
            senderUserId: USER,
            groupId: GROUP,
            message: "שלום",
            sendKind: "report",
          },
        },
      ),
  ],
  [
    "uses a service call's line shared with the tenant",
    () =>
      send(
        userSend(
          manusLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest("POST", "rpc/tenant_can_use_integration", true),
        ),
        { ...SERVICE_SEND, body: { ...SERVICE_SEND.body, ...NAMED } },
      ),
  ],
  [
    "refuses a service call's line of another tenant",
    () =>
      send(
        userSend(
          manusLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest("POST", "rpc/tenant_can_use_integration", false),
        ),
        { ...SERVICE_SEND, body: { ...SERVICE_SEND.body, ...NAMED } },
      ),
  ],
  [
    "answers a failed line lookup with 500",
    () => send(userSend(rest("GET", "tenant_integrations", new Status(500)))),
  ],
  [
    "refuses a service send to a client without proof",
    () =>
      send(userSend(recipient("client", [CLIENT])), {
        ...SERVICE_SEND,
        body: { ...SERVICE_SEND.body, sendKind: "report" },
      }),
  ],
  [
    "blocks a send in staging safe mode",
    () =>
      withEnv({ APP_ENV: "staging", STAGING_SAFE_MODE: "true" }, () =>
        send(userSend()),
      ),
  ],
];

Deno.test("send-manus-wa-message send", async (t) => {
  for (const [name, run] of SCENARIOS) {
    await t.step(name, async (step) => {
      await assertSnapshot(step, await run());
    });
  }
});

/** Runs `fn` with environment variables set, then restores them. */
async function withEnv<T>(
  values: Record<string, string>,
  fn: () => Promise<T>,
): Promise<T> {
  const before = Object.keys(values).map((k) => [k, Deno.env.get(k)] as const);
  for (const [k, v] of Object.entries(values)) {
    Deno.env.set(k, v);
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of before) {
      if (v === undefined) {
        Deno.env.delete(k);
      } else {
        Deno.env.set(k, v);
      }
    }
  }
}
