import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  withConsoleErrors,
  withConsoleLines,
} from "../_shared/testing/console-errors.ts";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { orgKeyRefusal } from "./org-key-refusal.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "33333333-3333-4333-8333-333333333333";
const USER = "22222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-12-27T13:25:00Z");

/** TENANT and OTHER_TENANT on the same trial with the same use today; USER is in TENANT only. */
function client({
  used = 10,
  usageDate = "2026-12-27",
  expiresAt = "2027-01-01T07:40:00Z",
  active = true,
  failing = {},
}: {
  used?: number;
  usageDate?: string;
  expiresAt?: string;
  active?: boolean;
  failing?: Record<string, string>;
} = {}) {
  const orgs = [TENANT, OTHER_TENANT];
  return fakeSupabase(
    {
      tenant_users: [{ tenant_id: TENANT, user_id: USER }],
      user_active_tenant: active ? [{ tenant_id: TENANT, user_id: USER }] : [],
      org_key_trials: orgs.map((tenant_id) => ({
        tenant_id,
        calls_per_day: 10,
        expires_at: expiresAt,
      })),
      org_key_trial_usage: orgs.map((tenant_id) => ({
        tenant_id,
        usage_date: usageDate,
        use_kind: "call",
        use_count: used,
      })),
    },
    {
      rpc: { get_user_tenant_id: () => TENANT, is_super_admin: () => false },
      failing,
    },
  ) as unknown as DbClient;
}

describe("orgKeyRefusal", () => {
  it("says today's calls are used up, not that a key is needed", async () => {
    for (const asked of [TENANT, undefined]) {
      const refusal = await orgKeyRefusal(USER, asked, client(), NOW);
      assertEquals(refusal.error, "daily_calls_used_up");
      assertStringIncludes(refusal.message, "נגמרה מכסת השיחות");
    }
  });

  it("asks for a personal key when the trial is over or has calls left", async () => {
    for (const db of [
      client({ expiresAt: "2026-12-27T13:00:00Z" }),
      client({ used: 9 }),
      client({ usageDate: "2026-12-26" }),
    ]) {
      const refusal = await orgKeyRefusal(USER, TENANT, db, NOW);
      assertEquals(refusal.error, "personal_key_required");
    }
  });

  it("tells nothing about the trial of an org the caller is not in", async () => {
    const { result } = await withConsoleLines("warn", () =>
      orgKeyRefusal(USER, OTHER_TENANT, client(), NOW),
    );
    assertEquals(result.error, "personal_key_required");
  });

  it("asks for a personal key when no org is asked for and none is active", async () => {
    const db = client({ active: false });
    const refusal = await orgKeyRefusal(USER, undefined, db, NOW);
    assertEquals(refusal.error, "personal_key_required");
  });

  it("logs a failed read and asks for a personal key", async () => {
    const db = client({ failing: { org_key_trials: "down" } });
    const { result, logged } = await withConsoleErrors(() =>
      orgKeyRefusal(USER, TENANT, db, NOW),
    );
    assertEquals(result.error, "personal_key_required");
    assertStringIncludes(logged, "key trial read failed");
  });
});
