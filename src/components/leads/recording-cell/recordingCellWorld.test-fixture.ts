/** Logging fakes (Supabase, toast, processing start) with seeded outcomes for the lead recording cell characterization test. */
export {
  pick,
  rng,
} from "@/components/tasks/backlog-panel/backlogWorld.test-fixture";

/** The run's log and the outcomes the fakes hand out in call order. */
export const world = {
  log: [] as Array<string>,
  outcomes: [] as Array<unknown>,
};

/** Appends one line to the run's log. */
export function log(line: string): void {
  world.log.push(line);
}

/** JSON with files named. */
export function show(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) =>
    x instanceof File ? `File(${x.name},${x.type})` : x,
  );
}

function next(): unknown {
  return world.outcomes.length ? world.outcomes.shift() : { error: null };
}

async function held<T>(value: T): Promise<T> {
  for (let i = 0; i < 2; i++) {
    await new Promise((done) => setTimeout(done, 0));
  }
  return value;
}

function call(name: string) {
  return (...args: Array<unknown>) => {
    log(`${name}(${args.map(show).join(",")})`);
    return held(next());
  };
}

/** The fake supabase client: storage calls, and inserts read back with select().single(). */
export const fakeSupabase = {
  from: (table: string) => ({
    insert: (row: unknown) => ({
      select: (cols: string) => ({
        single: () => {
          log(`insert ${table} ${show(row)} select ${cols}`);
          return held(next());
        },
      }),
    }),
  }),
  storage: {
    from: (bucket: string) => {
      log(`bucket ${bucket}`);
      return {
        upload: call("upload"),
        createSignedUrl: call("createSignedUrl"),
      };
    },
  },
};
