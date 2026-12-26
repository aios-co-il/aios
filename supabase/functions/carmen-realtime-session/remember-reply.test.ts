import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { withConsoleErrors } from "../_shared/testing/console-errors.ts";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { rememberReply } from "./remember-reply.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "33333333-3333-4333-8333-333333333333";
const USER = "22222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-12-23T15:10:00Z");

/** A member of TENANT, with a project there unless `projects` is false, and the writes it made. */
function client({ projects = true, full = false } = {}) {
  const writes: Array<Record<string, unknown>> = [];
  const route = {
    id: "r1",
    tenant_id: TENANT,
    owner_user_id: USER,
    active: true,
    purpose: "chat",
  };
  const db = fakeSupabase(
    {
      tenant_users: [{ tenant_id: TENANT, user_id: USER }],
      carmen_project_routes: projects ? [route] : [],
    },
    {
      rpc: {
        is_super_admin: () => false,
        team_memory_write: (args) => {
          writes.push(args);
          return { saved: true };
        },
      },
      failing: full ? { team_memory_write: "owner already has 60 items" } : {},
    },
  );
  return { db: db as unknown as DbClient, writes };
}

describe("rememberReply", () => {
  it("keeps the user's words for good, for them and their org alone", async () => {
    const { db, writes } = client();

    const reply = await rememberReply(
      USER,
      TENANT,
      " תזכרי שאורי זה אורי ולא אוריה ",
      db,
      NOW,
    );

    assertEquals(reply, { status: 200, body: { saved: true } });
    assertEquals(writes.length, 1);
    const { p_key, ...rest } = writes[0];
    assertMatch(String(p_key), /^said\.[0-9a-f]{16}$/);
    assertEquals(rest, {
      p_tenant_id: TENANT,
      p_user_id: USER,
      p_scope: "long",
      p_content:
        "המשתמש ביקש בשיחה קולית לזכור (23.12 17:10): תזכרי שאורי זה אורי ולא אוריה",
      p_source_label: "lilo",
    });
  });

  it("refuses an org the caller is not in, and writes nothing", async () => {
    const { db, writes } = client();
    const reply = await rememberReply(USER, OTHER_TENANT, "תזכרי", db, NOW);
    assertEquals(reply.status, 403);
    assertEquals(writes, []);
  });

  it("says it saved nothing for a user without projects", async () => {
    const { db, writes } = client({ projects: false });
    assertEquals(await rememberReply(USER, TENANT, "תזכרי", db, NOW), {
      status: 200,
      body: { saved: false, reason: "no_projects" },
    });
    assertEquals(writes, []);
  });

  it("never reports a failed write as saved", async () => {
    const { db } = client({ full: true });
    const { result } = await withConsoleErrors(() =>
      rememberReply(USER, TENANT, "תזכרי", db, NOW),
    );
    assertEquals(result, {
      status: 500,
      body: { saved: false, reason: "failed" },
    });
  });

  it("refuses empty or overlong words", async () => {
    const { db } = client();
    for (const words of ["  ", 7, "א".repeat(901)]) {
      const reply = await rememberReply(USER, TENANT, words, db, NOW);
      assertEquals(reply.status, 400);
    }
  });
});
