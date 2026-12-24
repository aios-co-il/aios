import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import { MAX_IP_LINKS_HOUR, MAX_TENANT_LINKS_DAY } from "./limits.ts";
import { startPublicOnboarding } from "./start.ts";

type Db = Parameters<typeof startPublicOnboarding>[0];
type Row = Record<string, unknown>;

const IP = "a".repeat(64);
const SETS = [
  { id: "set-other", tenant_id: "org-2", key: "default" },
  { id: "set-1", tenant_id: "site-org", key: "default" },
];

function db(claim: (args: Row) => unknown, sets: Array<Row> = SETS) {
  const calls: Array<Row> = [];
  const fake = fakeSupabase(
    { onboarding_question_sets: sets },
    {
      rpc: {
        onboarding_claim_public_link: (args: Row) => {
          calls.push(args);
          return claim(args);
        },
      },
    },
  );
  return { db: fake as unknown as Db, calls };
}

Deno.test(
  "a visitor's link is claimed in the site's org with its own question set",
  async () => {
    const { db: fake, calls } = db(() => "ok");
    const result = await startPublicOnboarding(fake, "site-org", IP);
    assertEquals(result.status, "ok");
    assertEquals(calls.length, 1);
    assertEquals(calls[0].p_tenant_id, "site-org");
    assertEquals(calls[0].p_question_set_id, "set-1");
    assertEquals(calls[0].p_ip_hash, IP);
    assertEquals(calls[0].p_max_ip_links_hour, MAX_IP_LINKS_HOUR);
    assertEquals(calls[0].p_max_tenant_links_day, MAX_TENANT_LINKS_DAY);
    assert(/^[0-9a-f]{64}$/.test(String(calls[0].p_token_hash)));
    if (result.status === "ok") {
      assert(!String(calls[0].p_token_hash).includes(result.token));
    }
  },
);

Deno.test("a refused claim gives its reason and no token", async () => {
  for (const reason of ["ip_limit", "daily_limit"] as const) {
    const { db: fake } = db(() => reason);
    assertEquals(await startPublicOnboarding(fake, "site-org", IP), {
      status: reason,
    });
  }
});

Deno.test("no question set in the site's org claims nothing", async () => {
  const { db: fake, calls } = db(() => "ok", [SETS[0]]);
  assertEquals(
    (await startPublicOnboarding(fake, "site-org", IP)).status,
    "no_question_set",
  );
  assertEquals(calls.length, 0);
});

Deno.test("an unknown claim answer is an error, not a link", async () => {
  const { db: fake } = db(() => "weird");
  await assertRejects(() => startPublicOnboarding(fake, "site-org", IP));
});
