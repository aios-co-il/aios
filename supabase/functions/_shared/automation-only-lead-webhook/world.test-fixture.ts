/**
 * A recording stand-in for the supabase client and fetch, for the
 * automation-only lead webhook characterization test. Every builder call is
 * logged in order; each awaited query answers from the scenario's world.
 */

type Row = Record<string, unknown>;
export type Call = [string, ...Array<unknown>];
export type Answer = { data: unknown; error: unknown };

/** What one scenario's database and network answer. */
export type World = {
  automation: Row | null;
  triggerStep: Row | null;
  triggerSteps: Array<Row> | null;
  client: Row | null;
  contact: Row | null;
  lock: Answer;
  recentRuns: Array<Row> | null;
  receiptError: Row | null;
  trigger: { status: number; body: string };
};

/** A client that logs every call and answers per table from `world`. */
export function recordingSupabase(world: World, log: Array<Call>) {
  const answerFor = (table: string, calls: Array<Call>): Answer => {
    const single = calls.some(([name]) => name === "maybeSingle");
    if (table === "automations") {
      return { data: world.automation, error: null };
    }
    if (table === "automation_flow_steps") {
      return single
        ? { data: world.triggerStep, error: null }
        : { data: world.triggerSteps, error: null };
    }
    if (table === "clients") {
      return { data: world.client, error: null };
    }
    if (table === "client_contacts") {
      return { data: world.contact, error: null };
    }
    if (table === "automation_logs") {
      return { data: world.recentRuns, error: null };
    }
    if (table === "lead_notification_events") {
      return { data: null, error: world.receiptError };
    }
    return { data: null, error: null };
  };
  return {
    from(table: string) {
      const calls: Array<Call> = [];
      log.push(["from", table]);
      const done = () => Promise.resolve(answerFor(table, calls));
      const builder: Record<string, unknown> = {};
      for (const name of [
        "select",
        "eq",
        "gte",
        "order",
        "limit",
        "in",
        "neq",
      ]) {
        builder[name] = (...args: Array<unknown>) => {
          calls.push([name, ...args]);
          log.push([name, ...args]);
          return builder;
        };
      }
      builder.insert = (row: unknown) => {
        log.push(["insert", row]);
        return done();
      };
      builder.maybeSingle = () => {
        calls.push(["maybeSingle"]);
        log.push(["maybeSingle"]);
        return done();
      };
      builder.then = (
        ok: (a: Answer) => unknown,
        bad?: (e: unknown) => unknown,
      ) => done().then(ok, bad);
      return builder;
    },
    rpc(name: string, args: unknown) {
      log.push(["rpc", name, args]);
      return Promise.resolve(world.lock);
    },
  };
}

/** A fetch that logs the request and answers with the world's trigger reply. */
export function recordingFetch(world: World, log: Array<Call>) {
  return (url: string | URL | Request, init?: RequestInit) => {
    log.push(["fetch", String(url), init?.method, init?.headers, init?.body]);
    return Promise.resolve(
      new Response(world.trigger.body, { status: world.trigger.status }),
    );
  };
}
