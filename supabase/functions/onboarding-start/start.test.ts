import { assertEquals } from "jsr:@std/assert@1";
import { MAX_IP_LINKS_HOUR, MAX_TENANT_LINKS_DAY } from "./limits.ts";
import { startPublicOnboarding } from "./start.ts";

type Db = Parameters<typeof startPublicOnboarding>[0];
type Row = Record<string, unknown>;

const NOW = new Date("2026-12-24T10:00:00Z");
const IP = "a".repeat(64);
const OTHER_IP = "b".repeat(64);

/**
 * Just enough of the client for start.ts: counts on onboarding_links with eq/not/gte filters,
 * the question-set lookup and the link insert.
 */
function fakeDb(links: Array<Row>, sets: Array<Row>) {
  const inserts: Array<Row> = [];
  const db = {
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = [];
      function matches() {
        const rows = table === "onboarding_links" ? links : sets;
        return rows.filter((r) => filters.every((f) => f(r)));
      }
      const builder = {
        select: () => builder,
        eq(col: string, val: unknown) {
          filters.push((r) => r[col] === val);
          return builder;
        },
        not(col: string) {
          filters.push((r) => r[col] !== null && r[col] !== undefined);
          return builder;
        },
        gte(col: string, val: string) {
          filters.push((r) => String(r[col]) >= val);
          return builder;
        },
        maybeSingle: () =>
          Promise.resolve({ data: matches()[0] ?? null, error: null }),
        insert(row: Row) {
          inserts.push(row);
          return Promise.resolve({ error: null });
        },
        then(resolve: (v: unknown) => void) {
          resolve({ count: matches().length, error: null });
        },
      };
      return builder;
    },
  };
  return { db: db as unknown as Db, inserts };
}

const SETS = [
  { id: "set-other", tenant_id: "org-2", key: "default" },
  { id: "set-1", tenant_id: "site-org", key: "default" },
];

function link(
  ipHash: string | null,
  minutesAgo: number,
  tenantId = "site-org",
) {
  return {
    tenant_id: tenantId,
    ip_hash: ipHash,
    created_at: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(),
  };
}

Deno.test(
  "a visitor gets a new open link in the site's org, keyed by IP hash",
  async () => {
    const { db, inserts } = fakeDb([], SETS);
    const result = await startPublicOnboarding(db, "site-org", IP, NOW);
    assertEquals(result.status, "ok");
    assertEquals(inserts.length, 1);
    assertEquals(inserts[0].tenant_id, "site-org");
    assertEquals(inserts[0].question_set_id, "set-1");
    assertEquals(inserts[0].lead_id, null);
    assertEquals(inserts[0].client_id, null);
    assertEquals(inserts[0].created_by, null);
    assertEquals(inserts[0].ip_hash, IP);
  },
);

Deno.test(
  "an IP past its hourly limit gets no link; older and other IPs don't count",
  async () => {
    const recent = Array.from({ length: MAX_IP_LINKS_HOUR }, () =>
      link(IP, 10),
    );
    const { db, inserts } = fakeDb(recent, SETS);
    assertEquals(
      (await startPublicOnboarding(db, "site-org", IP, NOW)).status,
      "ip_limit",
    );
    assertEquals(inserts.length, 0);

    const mixed = [
      ...Array.from({ length: MAX_IP_LINKS_HOUR }, () => link(IP, 90)),
      ...Array.from({ length: MAX_IP_LINKS_HOUR }, () => link(OTHER_IP, 5)),
      ...Array.from({ length: MAX_IP_LINKS_HOUR }, () => link(IP, 5, "org-2")),
    ];
    const second = fakeDb(mixed, SETS);
    assertEquals(
      (await startPublicOnboarding(second.db, "site-org", IP, NOW)).status,
      "ok",
    );
  },
);

Deno.test(
  "the org's daily cap counts only public links of that org",
  async () => {
    const full = Array.from({ length: MAX_TENANT_LINKS_DAY }, (_, i) =>
      link(i % 2 ? OTHER_IP : "c".repeat(64), 120),
    );
    const { db } = fakeDb(full, SETS);
    assertEquals(
      (await startPublicOnboarding(db, "site-org", IP, NOW)).status,
      "daily_limit",
    );

    const cardLinks = Array.from({ length: MAX_TENANT_LINKS_DAY }, () =>
      link(null, 120),
    );
    const second = fakeDb(cardLinks, SETS);
    assertEquals(
      (await startPublicOnboarding(second.db, "site-org", IP, NOW)).status,
      "ok",
    );
  },
);

Deno.test("no question set in the site's org makes no link", async () => {
  const { db, inserts } = fakeDb([], [SETS[0]]);
  assertEquals(
    (await startPublicOnboarding(db, "site-org", IP, NOW)).status,
    "no_question_set",
  );
  assertEquals(inserts.length, 0);
});
