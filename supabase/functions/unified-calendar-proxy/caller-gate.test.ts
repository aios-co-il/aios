import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://this-project.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
type Caller = "member" | "superAdmin" | "stranger";

/** One calendar request from this caller; the answer and whether Unified.to was called. */
async function call(caller: Caller, body: Record<string, unknown>) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables: {
      tenant_users: [
        { tenant_id: caller === "member" ? TENANT : OTHER, user_id: USER },
      ],
      tenant_integrations: [
        {
          tenant_id: TENANT,
          integration_type: "unified_calendar",
          settings: { unified_connection_id: "conn-own" },
        },
        { tenant_id: OTHER, settings: { unified_connection_id: "conn-other" } },
      ],
    },
    rpc: { is_super_admin: () => caller === "superAdmin" },
    other: () => Response.json([]),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    UNIFIED_API_KEY: "unified-key",
  };
  const res = await withRuntime({ env, fetch: http.fetch }, async () => {
    const handle = await servedHandler(new URL("./index.ts", import.meta.url));
    return await handle(
      new Request(`${SUPABASE_URL}/functions/v1/unified-calendar-proxy`, {
        method: "POST",
        headers: { Authorization: "Bearer user-token" },
        body: JSON.stringify({ tenant_id: TENANT, ...body }),
      }),
    );
  });
  const unified = http.calls.filter(
    (c) => !c.url.href.startsWith(SUPABASE_URL),
  );
  return { status: res.status, body: await res.json(), unified };
}

const options = { sanitizeOps: false, sanitizeResources: false };
const forbidden = { error: "Forbidden" };

Deno.test(
  "a caller outside the tenant cannot reach its calendar",
  options,
  async () => {
    for (const body of [
      { action: "list_events" },
      { action: "delete_event", eventId: "e1" },
      { action: "list_events", connection_id: "conn-own" },
    ]) {
      const { status, body: answer, unified } = await call("stranger", body);

      assertEquals([status, answer, unified.length], [403, forbidden, 0]);
    }
  },
);

Deno.test(
  "a member cannot name another tenant's connection",
  options,
  async () => {
    for (const connection_id of ["conn-other", "conn-unknown"]) {
      const { status, body, unified } = await call("member", {
        action: "list_events",
        connection_id,
      });

      assertEquals([status, body, unified.length], [403, forbidden, 0]);
    }
  },
);

Deno.test(
  "a member or super admin reaches the tenant's own connection",
  options,
  async () => {
    for (const caller of ["member", "superAdmin"] as const) {
      for (const connection_id of [undefined, "conn-own"]) {
        const { status, unified } = await call(caller, {
          action: "list_events",
          connection_id,
        });

        assertEquals(
          [status, unified.map((c) => c.url.pathname)],
          [200, ["/unified/calendar/conn-own/event"]],
        );
      }
    }
  },
);
