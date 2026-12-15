/** Seeded query states and a logging save for the auto-send matrix's characterization test. */
import {
  CLIENT_AUTO_SEND_KINDS,
  CLIENT_AUTO_SEND_TARGETS,
} from "../clientAutoSendLabels";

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

type Query<T> = {
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
  data: T;
};

function query<T>(r: () => number, data: T): Query<T> {
  const state = pick(r, ["ok", "ok", "ok", "ok", "pending", "error"]);
  return {
    isPending: state === "pending",
    isError: state === "error",
    isSuccess: state === "ok",
    data,
  };
}

/** The run's hook answers and the save log. */
export const world = {
  log: [] as Array<string>,
  optIns: query(() => 0, [] as Array<unknown>),
  canManage: query(() => 0, false as unknown),
  card: query(() => 0, {} as unknown),
  save: { isPending: false, variables: undefined as unknown },
};

/** Seeds every hook's answer for one render. */
export function seedWorld(r: () => number): void {
  const optIns = CLIENT_AUTO_SEND_KINDS.flatMap((kind) =>
    CLIENT_AUTO_SEND_TARGETS.filter(() => r() < 0.4).map((target) => ({
      send_kind: kind,
      target,
      enabled: r() < 0.7,
    })),
  );
  world.optIns = query(r, optIns);
  world.canManage = query(r, pick(r, [true, false, null, "true"]));
  world.card = query(r, {
    tenant_id: pick(r, ["t1", null]),
    targets: Object.fromEntries(
      CLIENT_AUTO_SEND_TARGETS.map((t) => [t, r() < 0.6]),
    ),
  });
  // A finished save keeps its variables, so they can name a real switch.
  const last = {
    kind: pick(r, CLIENT_AUTO_SEND_KINDS),
    target: pick(r, CLIENT_AUTO_SEND_TARGETS),
    enabled: r() < 0.5,
  };
  world.save = {
    isPending: r() < 0.3,
    variables: pick(r, [undefined, last, last]),
  };
}

/** The fake hooks the matrix reads. */
export const fakeHooks = {
  useClientAutoSendOptIns: (id: string) => {
    world.log.push(`optIns ${id}`);
    return { optIns: world.optIns, canManage: world.canManage };
  },
  useClientCardTargets: (id: string) => {
    world.log.push(`card ${id}`);
    return world.card;
  },
  useSetClientAutoSend: (id: string) => {
    world.log.push(`save ${id}`);
    return {
      ...world.save,
      mutate: (v: unknown) => world.log.push(`mutate ${JSON.stringify(v)}`),
    };
  },
};
