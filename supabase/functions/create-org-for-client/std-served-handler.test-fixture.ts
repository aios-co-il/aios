// Captures the handler of a function served with deno.land/std@0.190.0's
// `serve`: that serve listens with Deno.listen and reads requests through
// Deno.serveHttp, so both are replaced by an in-memory connection while the
// entry module loads. Each call then goes through std's real request loop.

type Handler = (req: Request) => Promise<Response>;
type RequestEvent = {
  request: Request;
  respondWith(response: Response): Promise<void>;
};

export async function stdServedHandler(
  load: () => Promise<unknown>,
): Promise<Handler> {
  const deno = Deno as unknown as Record<string, unknown>;
  const saved = { listen: deno.listen, serveHttp: deno.serveHttp };
  const addr = { transport: "tcp", hostname: "127.0.0.1", port: 8000 };
  const queued: Array<RequestEvent> = [];
  const waiting: Array<(event: RequestEvent) => void> = [];
  let accepted = false;
  let connected!: () => void;
  const ready = new Promise<void>((resolve) => (connected = resolve));

  deno.listen = () => ({
    addr,
    accept() {
      if (accepted) {
        return new Promise(() => {});
      }
      accepted = true;
      return Promise.resolve({ localAddr: addr, remoteAddr: addr, close() {} });
    },
    close() {},
  });
  deno.serveHttp = () => {
    connected();
    return {
      nextRequest: () =>
        new Promise<RequestEvent>((resolve) => {
          const event = queued.shift();
          if (event) {
            resolve(event);
          } else {
            waiting.push(resolve);
          }
        }),
      close() {},
    };
  };

  const log = console.log;
  console.log = () => {}; // std prints "Listening on ..."
  try {
    await load();
    await ready;
  } finally {
    console.log = log;
    deno.listen = saved.listen;
    deno.serveHttp = saved.serveHttp;
  }

  return (request) =>
    new Promise<Response>((resolve) => {
      const event: RequestEvent = {
        request,
        respondWith: (response) => {
          resolve(response);
          return Promise.resolve();
        },
      };
      const next = waiting.shift();
      if (next) {
        next(event);
      } else {
        queued.push(event);
      }
    });
}
