// A Chrome DevTools Protocol connection over Node's own WebSocket.

/** One CDP connection: send() answers each command, by id. */
export type Cdp = {
  send: (method: string, params?: object) => Promise<Record<string, unknown>>;
  close: () => void;
};

/** Opens the page's socket; each send() resolves with its result or rejects with its error. */
export function connect(url: string, timeoutMs: number): Promise<Cdp> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const pending = new Map<
      number,
      {
        resolve: (value: Record<string, unknown>) => void;
        reject: (error: Error) => void;
      }
    >();
    let nextId = 1;
    const timer = setTimeout(
      () => reject(new Error("report_shot: devtools did not connect")),
      timeoutMs,
    );
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as {
        id?: number;
        result?: Record<string, unknown>;
        error?: { message?: string };
      };
      const waiter = message.id ? pending.get(message.id) : undefined;
      if (!waiter || !message.id) {
        return;
      }
      pending.delete(message.id);
      if (message.error) {
        waiter.reject(
          new Error(
            `report_shot: ${message.error.message ?? "devtools error"}`,
          ),
        );
      } else {
        waiter.resolve(message.result ?? {});
      }
    });
    socket.addEventListener("error", () =>
      reject(new Error("report_shot: devtools socket failed")),
    );
    socket.addEventListener("open", () => {
      clearTimeout(timer);
      resolve({
        send: (method, params = {}) =>
          new Promise((resolveSend, rejectSend) => {
            const id = nextId++;
            pending.set(id, { resolve: resolveSend, reject: rejectSend });
            socket.send(JSON.stringify({ id, method, params }));
          }),
        close: () => socket.close(),
      });
    });
  });
}
