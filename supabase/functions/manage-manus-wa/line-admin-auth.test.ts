import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";

import {
  CAMPAIGNER,
  FOREIGN_SERVICE,
  MANAGER,
  MEMBER,
  OUTSIDER,
  OWN_GATEWAY,
  OWNER,
  OWNER_B,
  run,
  SUPABASE_URL,
  SUPER,
  TENANT,
  TENANT_B,
} from "./index.test-fixture.ts";
import { SERVICE_KEY } from "./test-fixtures.ts";

/** A create_instance body for `tenantId`. */
function create(tenantId: string) {
  return { action: "create_instance", tenantId, displayName: "Carmen" };
}

/** The table writes the handler made (RPC calls are reads here). */
function writes(http: Awaited<ReturnType<typeof run>>["http"]) {
  return http.calls.filter(
    (c) =>
      c.url.origin === SUPABASE_URL &&
      c.method !== "GET" &&
      !c.url.pathname.startsWith("/rest/v1/rpc/"),
  );
}

const WORKER_ENV = { MANUS_GATEWAY_WORKER_SECRET: "worker-secret" };

Deno.test({
  name: "manage-manus-wa line management access",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "create_instance: only an owner, team manager or super admin of the tenant creates a line there",
      async () => {
        const openedIn: Array<unknown> = [];
        const { replies, gateway } = await run(
          [
            { token: OUTSIDER, body: create(TENANT) },
            { token: CAMPAIGNER, body: create(TENANT) },
            { token: MEMBER, body: create(TENANT) },
            { token: OWNER_B, body: create(TENANT) },
            { token: OWNER, body: create(TENANT_B) },
            { token: OWNER, body: create(TENANT) },
            { token: MANAGER, body: create(TENANT) },
            { token: SUPER, body: create(TENANT_B) },
          ],
          {},
          { ...WORKER_ENV, WA_GATEWAY_URL: OWN_GATEWAY },
          {
            wa_gateway_open_line: ({ p_tenant_id }) => {
              openedIn.push(p_tenant_id);
              return { integration_id: "line-9", instance_id: "inst-9" };
            },
          },
        );

        assertEquals(
          replies.map((r) => r.status),
          [403, 403, 403, 403, 403, 200, 200, 200],
        );
        assertEquals(replies[0].body, { error: "Forbidden" });
        assertStrictEquals(gateway.length, 0);
        assertEquals(openedIn, [TENANT, TENANT, TENANT_B]);
      },
    );

    await t.step(
      "get_qr_link: another org's line, a raw instanceId or a member without an admin role gets 403 and no QR",
      async () => {
        function qr(extra: Record<string, unknown>) {
          return { action: "get_qr_link", ...extra };
        }
        const { replies, gateway } = await run(
          [
            { token: OWNER, body: qr({ integrationId: "manus-b" }) },
            {
              token: OWNER,
              body: qr({ tenantId: TENANT, integrationId: "manus-b" }),
            },
            {
              token: OWNER,
              body: qr({ tenantId: TENANT, instanceId: "inst-b" }),
            },
            {
              token: OWNER,
              body: qr({ integrationId: "manus-1", instanceId: "inst-b" }),
            },
            { token: CAMPAIGNER, body: qr({ integrationId: "manus-1" }) },
            { token: OWNER, body: qr({ integrationId: "manus-1" }) },
            { token: OWNER_B, body: qr({ integrationId: "manus-b" }) },
          ],
          {},
          WORKER_ENV,
        );

        assertEquals(
          replies.map((r) => r.status),
          [403, 403, 403, 403, 403, 200, 200],
        );
        assertEquals(
          gateway.map((c) => c.url.pathname),
          [
            "/api/admin/instances/inst-1/qr-token",
            "/api/admin/instances/inst-b/qr-token",
          ],
        );
      },
    );

    await t.step(
      "get_status: another org's line gets 403 before any gateway call; the tenant's admins and a super admin read it",
      async () => {
        function status(integrationId: string) {
          return { action: "get_status", integrationId };
        }
        const { replies, gateway } = await run(
          [
            { token: OWNER, body: status("manus-b") },
            { token: OUTSIDER, body: status("manus-1") },
            { token: CAMPAIGNER, body: status("manus-1") },
            { token: OWNER, body: status("missing-line") },
            { token: MANAGER, body: status("manus-1") },
            { token: SUPER, body: status("manus-b") },
          ],
          {},
          WORKER_ENV,
        );

        assertEquals(
          replies.map((r) => r.status),
          [403, 403, 403, 403, 200, 200],
        );
        assertEquals(
          gateway.map((c) => c.url.pathname),
          [
            "/api/admin/instances/inst-1/status",
            "/api/admin/instances/inst-b/status",
          ],
        );
      },
    );

    await t.step(
      "an admin naming their own tenant gets 403 for an unknown line or a non-Manus line, as for another org's line",
      async () => {
        function status(integrationId: string) {
          return { action: "get_status", integrationId, tenantId: TENANT };
        }
        const { replies, gateway } = await run(
          [
            { token: OWNER, body: status("missing-line") },
            { token: OWNER, body: status("green-1") },
            { token: OWNER, body: status("manus-b") },
            { token: OWNER, body: status("manus-1") },
          ],
          {},
          WORKER_ENV,
        );

        assertEquals(replies.slice(0, 3), [
          { status: 403, body: { error: "Forbidden" } },
          { status: 403, body: { error: "Forbidden" } },
          { status: 403, body: { error: "Forbidden" } },
        ]);
        assertStrictEquals(replies[3].status, 200);
        assertEquals(
          gateway.map((c) => c.url.pathname),
          ["/api/admin/instances/inst-1/status"],
        );
      },
    );

    await t.step(
      "sync_groups: an admin of another org gets 403 and nothing is read from the gateway or written",
      async () => {
        function sync(tenantId: string) {
          return { action: "sync_groups", tenantId };
        }
        const { replies, gateway, http } = await run([
          { token: OWNER, body: sync(TENANT_B) },
          { token: CAMPAIGNER, body: sync(TENANT) },
        ]);

        assertEquals(
          replies.map((r) => r.status),
          [403, 403],
        );
        assertStrictEquals(gateway.length, 0);
        assertEquals(writes(http), []);

        const own = await run([{ token: OWNER, body: sync(TENANT) }]);

        assertStrictEquals(
          own.gateway.some((c) => c.url.pathname.endsWith("/inst-1/groups")),
          true,
        );
      },
    );

    await t.step(
      "this project's service-role key is the trusted service path; another project's is 401",
      async () => {
        const { replies, gateway } = await run(
          [
            { token: SERVICE_KEY, body: create(TENANT_B) },
            {
              token: SERVICE_KEY,
              body: { action: "get_status", integrationId: "manus-b" },
            },
            { token: FOREIGN_SERVICE, body: create(TENANT) },
          ],
          {},
          { ...WORKER_ENV, WA_GATEWAY_URL: OWN_GATEWAY },
          {
            wa_gateway_open_line: () => ({
              integration_id: "line-9",
              instance_id: "inst-9",
            }),
          },
        );

        assertEquals(
          replies.map((r) => r.status),
          [200, 200, 401],
        );
        assertStrictEquals(gateway.length, 1);
      },
    );

    await t.step(
      "a failed role lookup is a 500 with no detail, and nothing reaches the gateway",
      async () => {
        const { replies, gateway } = await run(
          [{ token: OWNER, body: create(TENANT) }],
          { tenant_users: "permission denied for table tenant_users" },
          WORKER_ENV,
        );

        assertEquals(replies[0], {
          status: 500,
          body: { error: "Internal error" },
        });
        assertStrictEquals(gateway.length, 0);
      },
    );
  },
});
