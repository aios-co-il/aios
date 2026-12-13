/** A logging fake Supabase client with seeded outcomes for the attachment storage characterization test. */
export {
  pick,
  rng,
} from "@/components/tasks/backlog-panel/backlogWorld.test-fixture";

/** The run's log and the outcomes the fake hands out, consumed in call order. */
export const world = {
  log: [] as Array<string>,
  outcomes: [] as Array<unknown>,
  uuid: 0,
};

/** Appends one line to the run's log. */
export function log(line: string): void {
  world.log.push(line);
}

function next(): unknown {
  return world.outcomes.length ? world.outcomes.shift() : { error: null };
}

function show(v: unknown): string {
  if (v instanceof File) {
    return `File(${v.name},${v.type},${v.size})`;
  }
  return JSON.stringify(v) ?? "undefined";
}

/** Logs a call with its arguments and resolves to the next seeded outcome. */
function call(name: string) {
  return async (...args: Array<unknown>) => {
    log(`${name}(${args.map(show).join(",")})`);
    return next();
  };
}

/** The fake supabase client: every table and bucket call is logged. */
export const fakeSupabase = {
  from: (table: string) => {
    log(`from ${table}`);
    return {
      insert: call("insert"),
      delete: () => {
        log("delete");
        return { eq: call("delete.eq") };
      },
    };
  },
  storage: {
    from: (bucket: string) => {
      log(`bucket ${bucket}`);
      return {
        upload: call("upload"),
        remove: call("remove"),
        createSignedUrls: call("createSignedUrls"),
        createSignedUrl: call("createSignedUrl"),
      };
    },
  },
};
