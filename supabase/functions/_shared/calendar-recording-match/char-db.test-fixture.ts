/** A logging stand-in for the admin client: every chain is recorded and answered from seeded rows per table. */
import { pick } from "../testing/seeded.ts";

type Answer = { data: unknown; error: { message: string } | null };

/** The run's log and the seeded answers, by table and call order. */
export const db = {
  log: [] as Array<string>,
  answers: {} as Record<string, Array<Answer>>,
};

function next(table: string): Answer {
  const list = db.answers[table] ?? [];
  return list.length ? (list.shift() as Answer) : { data: null, error: null };
}

/** The fake admin client. */
export const fakeAdmin = {
  from(table: string) {
    const ops: Array<string> = [];
    const chain: Record<string, unknown> = {};
    for (const op of ["select", "update", "eq", "in", "is", "ilike", "limit"]) {
      chain[op] = (...args: Array<unknown>) => {
        ops.push(`${op}(${args.map((a) => JSON.stringify(a)).join(",")})`);
        return chain;
      };
    }
    function settle(): Promise<Answer> {
      db.log.push(`${table}.${ops.join(".")}`);
      return Promise.resolve(next(table));
    }
    chain.maybeSingle = () => (ops.push("maybeSingle()"), settle());
    chain.then = (ok: (v: Answer) => unknown, bad: (e: unknown) => unknown) =>
      settle().then(ok, bad);
    return chain;
  },
};

/** Seeds the per-table answers for one scenario. */
export function seedDb(r: () => number): void {
  const err = { message: "db down" };
  function token(u: string) {
    return {
      user_id: u,
      access_token: `at-${u}`,
      refresh_token: pick(r, [null, `rt-${u}`]),
      expires_at: pick(r, [
        "2026-12-12T12:00:00Z",
        "2026-12-12T10:00:30Z",
        "bad",
      ]),
      google_email: `${u}@x.co`,
      needs_reconnect: r() < 0.15,
    };
  }
  db.answers = {
    clients: [
      pick(r, [
        {
          data: [
            { id: "c1", name: "Acme Ltd" },
            { id: "c2", name: "אקסיטו" },
            { id: "c3", name: "Acme" },
          ],
          error: null,
        },
        { data: [{ id: "c4", name: "לקוח אחר" }], error: null },
        { data: null, error: err },
      ]),
    ],
    tenant_users: [
      {
        data: pick(r, [[], [{ user_id: "u1" }, { user_id: "u2" }], null]),
        error: null,
      },
    ],
    campaigners: [{ data: pick(r, [[], [{ id: "k1" }], null]), error: null }],
    profiles: [
      { data: pick(r, [[{ id: "u3" }], [{ id: "u1" }], null]), error: null },
    ],
    calendar_tokens: [
      {
        data: [
          token("u1"),
          token("u2"),
          token("u3"),
          token("u4"),
          token("u5"),
          token("u6"),
        ].slice(0, Math.floor(r() * 7)),
        error: null,
      },
      {
        data: pick(r, [
          null,
          [token("h1")],
          [{ ...token("u1"), google_email: "HOST@x.co" }],
        ]),
        error: null,
      },
      ...Array.from({ length: 6 }, () =>
        pick(r, [
          { data: null, error: null },
          { data: null, error: err },
        ]),
      ),
    ],
    zoom_recordings: [
      pick(r, [
        { data: null, error: null },
        { data: null, error: null },
        { data: null, error: err },
      ]),
      pick(r, [
        { data: null, error: null },
        { data: null, error: err },
      ]),
    ],
  };
}
