// A service-role send through this handler over a fake Supabase REST API and
// a fake provider, shared by its tests.
import {
  type ResolverRow,
  TENANT,
} from "../_shared/client-send/fake-guard-db.ts";
import {
  callServedHandler,
  loadServedHandler,
  SERVICE_ROLE_KEY,
} from "../_shared/client-send/served-handler.ts";

export const SENDER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/**
 * A service-role send to a phone, with the resolver's answer for it and any
 * REST routes answered otherwise.
 */
export function send(
  body: Record<string, unknown>,
  recipient: ResolverRow,
  routes: Record<string, unknown> = {},
) {
  const request = new Request(
    "http://functions.test/send-meta-whatsapp-message",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenantId: TENANT,
        senderUserId: SENDER,
        phoneNumber: "050-1234567",
        message: "שלום",
        ...body,
      }),
    },
  );
  return callServedHandler(
    handler,
    request,
    {
      "GET /clients": [{ tenant_id: TENANT, phone: "050-1234567" }],
      "GET /tenant_users": [{ user_id: SENDER }],
      "POST /rpc/is_super_admin": false,
      "GET /tenant_integrations": [
        {
          id: "line-1",
          tenant_id: TENANT,
          user_id: SENDER,
          settings: { phone_number_id: "pn-1", graph_version: "v21.0" },
        },
      ],
      "GET /meta_whatsapp_tokens": [{ access_token: "meta-token" }],
      "POST /rpc/resolve_send_recipient": [recipient],
      ...routes,
    },
    { messages: [{ id: "wamid.1" }] },
  );
}
