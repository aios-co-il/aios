// Runs an entry that serves with deno.land std's serve() in a test: Deno.listen
// and Deno.serveHttp are replaced by an in-memory listener, so each request
// passed to the returned function reaches the handler as a new connection.
// deno-lint-ignore-file no-explicit-any

type Pending = { request: Request; done: (r: Response) => void };

/** A request sender and the function that puts Deno.listen back. */
export type StdServed = {
  send: (req: Request) => Promise<Response>;
  restore: () => void;
};

/** Imports `entry` with an in-memory listener. */
export async function stdServedHandler(entry: URL): Promise<StdServed> {
  const queue: Array<Pending> = [];
  let wake: (() => void) | null = null;
  const listener = {
    addr: { transport: "tcp", hostname: "0.0.0.0", port: 8000 },
    rid: 1,
    async accept() {
      while (queue.length === 0) {
        await new Promise<void>((r) => (wake = r));
      }
      const pending = queue.shift()!;
      return { pending, localAddr: listener.addr, remoteAddr: listener.addr };
    },
    close() {},
  };
  const saved = { listen: (Deno as any).listen, http: (Deno as any).serveHttp };
  const log = console.log;
  (Deno as any).listen = () => listener;
  (Deno as any).serveHttp = (conn: any) => {
    let served = false;
    return {
      nextRequest: () => {
        if (served) {
          return Promise.resolve(null);
        }
        served = true;
        const { request, done } = conn.pending as Pending;
        return Promise.resolve({
          request,
          respondWith: async (r: Response | Promise<Response>) => done(await r),
        });
      },
      close() {},
    };
  };
  console.log = () => {};
  try {
    await import(entry.href);
  } finally {
    console.log = log;
  }
  return {
    send: (request) =>
      new Promise<Response>((done) => {
        queue.push({ request, done });
        wake?.();
      }),
    restore: () => {
      (Deno as any).listen = saved.listen;
      (Deno as any).serveHttp = saved.http;
    },
  };
}
