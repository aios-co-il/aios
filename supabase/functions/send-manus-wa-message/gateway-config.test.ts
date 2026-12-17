import { assertEquals } from "jsr:@std/assert@1";
import { withConsoleErrors } from "../_shared/testing/console-errors.ts";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://this-project.supabase.co";
const SERVICE_KEY = "service-role-key-of-this-project";
const MANUS_HOST = "whatsappgw-pzpyrrww.manus.space";
const AIOS_GATEWAY = "https://wa-gateway-eta.vercel.app";
const TENANT = "11111111-1111-4111-8111-111111111111";
const MEMBER = "33333333-3333-4333-8333-333333333333";
const LINE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PHONE = "972501234567";

Deno.test({
  name: "send-manus-wa-message gateway config",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const http = fakeSupabaseHttp({
      supabaseUrl: SUPABASE_URL,
      tables: {
        tenant_integrations: [
          {
            id: LINE,
            tenant_id: TENANT,
            user_id: MEMBER,
            integration_type: "manus_wa",
            is_active: true,
            api_key: "wa-gateway-key",
            settings: {
              instance_id: "inst-lilo",
              gateway_url: AIOS_GATEWAY,
            },
          },
        ],
        tenant_users: [{ tenant_id: TENANT, user_id: MEMBER }],
      },
      rpc: {
        is_super_admin: () => false,
        tenant_can_use_integration: () => true,
        resolve_send_recipient: () => ({
          recipient_kind: "unknown",
          client_ids: [],
          lead_id: null,
          group_id: null,
          ambiguous: false,
          sender_staff: false,
        }),
      },
      other: () =>
        Response.json(
          { success: false, error: "Invalid API key" },
          { status: 401 },
        ),
    });
    const env = {
      SUPABASE_URL,
      SUPABASE_ANON_KEY: "anon",
      SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
      APP_ENV: "staging",
      STAGING_SAFE_MODE: "true",
      STAGING_ALLOWED_PHONE_NUMBERS: PHONE,
    };
    const { result } = await withConsoleErrors(() =>
      withRuntime({ env, fetch: http.fetch }, async () => {
        const handle = await servedHandler(
          new URL("./index.ts", import.meta.url),
        );
        const res = await handle(
          new Request(`${SUPABASE_URL}/functions/v1/send-manus-wa-message`, {
            method: "POST",
            headers: { Authorization: `Bearer ${SERVICE_KEY}` },
            body: JSON.stringify({
              tenantId: TENANT,
              senderUserId: MEMBER,
              integrationId: LINE,
              phoneNumber: PHONE,
              message: "reply text",
              waTraceId: "trace-prod-incident",
            }),
          }),
        );
        const body = await res.json();
        return {
          replies: { status: res.status, body },
          gatewayCalls: http.calls.filter(
            (c) =>
              c.url.hostname === MANUS_HOST ||
              c.url.hostname === "wa-gateway-eta.vercel.app",
          ),
        };
      }),
    );
    const { replies, gatewayCalls } = result;
    assertEquals(replies.status, 422);
    assertEquals(replies.body.error, "gateway_url_misconfigured");
    assertEquals(replies.body.code, "gateway_url_host_not_allowed");
    assertEquals(gatewayCalls.length, 0);
  },
});
