/** Logging fakes (Supabase, frame capture, IntersectionObserver) with seeded outcomes for the meeting frame characterization test. */
export {
  pick,
  rng,
} from "@/components/tasks/backlog-panel/backlogWorld.test-fixture";

type Entry = { isIntersecting: boolean };

/** The run's log, seeded outcomes and the live observers. */
export const world = {
  log: [] as Array<string>,
  tenantId: null as string | null,
  outcomes: [] as Array<unknown>,
  captureFails: false,
  observers: [] as Array<FakeObserver>,
};

/** Appends one line to the run's log. */
export function log(line: string): void {
  world.log.push(line);
}

function show(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) =>
    x instanceof Blob ? `Blob(${x.size},${x.type})` : x,
  );
}

function next(): unknown {
  return world.outcomes.length ? world.outcomes.shift() : { error: null };
}

function call(name: string) {
  return async (...args: Array<unknown>) => {
    log(`${name}(${args.map(show).join(",")})`);
    return next();
  };
}

/** A thenable update chain that logs each filter and resolves to the next outcome. */
function updateChain(values: unknown) {
  const filters: Array<string> = [];
  const chain = {
    eq: (c: string, v: unknown) => (filters.push(`eq ${c} ${show(v)}`), chain),
    in: (c: string, v: unknown) => (filters.push(`in ${c} ${show(v)}`), chain),
    then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => {
      log(`update ${show(values)} ${filters.join(" ")}`);
      return Promise.resolve(next()).then(ok, bad);
    },
  };
  return chain;
}

/** The fake supabase client. */
export const fakeSupabase = {
  from: (table: string) => {
    log(`from ${table}`);
    return { update: (values: unknown) => updateChain(values) };
  },
  storage: {
    from: (bucket: string) => {
      log(`bucket ${bucket}`);
      return {
        createSignedUrl: call("createSignedUrl"),
        upload: call("upload"),
      };
    },
  },
};

/** The fake frame capture. */
export async function fakeCapture(url: string): Promise<Blob> {
  log(`capture ${url}`);
  if (world.captureFails) {
    throw new Error("tainted");
  }
  return new Blob(["jpg!"], { type: "image/jpeg" });
}

/** A fake IntersectionObserver the test fires by hand. */
export class FakeObserver {
  active = true;
  constructor(private readonly cb: (entries: Array<Entry>) => void) {
    world.observers.push(this);
    log("observer new");
  }
  observe(): void {
    log("observer observe");
  }
  disconnect(): void {
    this.active = false;
    log("observer disconnect");
  }
  fire(isIntersecting: boolean): void {
    this.cb([{ isIntersecting }]);
  }
}
