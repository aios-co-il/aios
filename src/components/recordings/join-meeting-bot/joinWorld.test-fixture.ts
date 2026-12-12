/** Seeded props, assistant names and dispatch answers for the join-meeting-bot dialog's characterization test. */

/** A small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item of `list`. */
export function pick<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

type R = () => number;

/** Everything the fakes saw in one run, in order, plus dispatches waiting for a release step. */
export const out = {
  log: [] as Array<string>,
  held: [] as Array<() => void>,
};

type Answer = { data: unknown; error: unknown };

/** What the fakes answer in this run. */
export const world = {
  assistantName: "כרמן",
  answer: { data: {}, error: null } as Answer,
  hold: false,
};

/** Logs the dispatch request and answers it now, or when released. */
export function fakeInvoke(
  name: string,
  opts: { body: unknown },
): Promise<Answer> {
  out.log.push(`invoke ${name} ${JSON.stringify(opts.body)}`);
  const answer = world.answer;
  if (!world.hold) {
    return Promise.resolve(answer);
  }
  return new Promise((resolve) => out.held.push(() => resolve(answer)));
}

/** The seeded dialog props and fake answers for one render. */
export function seededProps(r: R) {
  world.assistantName = pick(r, ["כרמן", "מיני מי", ""]);
  world.answer = pick(r, [
    { data: { message: "בדרך" }, error: null },
    { data: {}, error: null },
    { data: { error: "אין חיבור" }, error: null },
    { data: null, error: new Error("relay down") },
  ]);
  world.hold = r() < 0.4;
  return {
    open: r() < 0.9,
    tenantId: pick(r, ["t-1", "t-1", null, undefined]),
    clients: [
      { id: "c-1", name: "לקוח א" },
      { id: "c-2", name: "Acme" },
    ].filter(() => r() < 0.7),
    campaigners: [{ id: "u-1", full_name: "רון" }].filter(() => r() < 0.7),
    agencies: pick(r, [
      [],
      [{ id: "a-1", name: "סוכנות" }],
      [
        { id: "a-1", name: "סוכנות" },
        { id: "a-2", name: "ראשית", is_default: true },
      ],
    ]),
    defaultClientId: pick(r, [undefined, "", "c-2"]),
  };
}
