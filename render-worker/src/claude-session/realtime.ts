/**
 * Wakes the claude-session worker the moment a message is queued (aios#1624), over Supabase
 * Realtime, instead of on the next poll. Polling stays as the fallback: a dropped socket, a
 * missed event or a database without the publication only costs the poll interval. Node's own
 * WebSocket speaks the Realtime (Phoenix) protocol here, so the worker keeps no dependencies.
 */

/** The WebSocket members this module uses; Node's global WebSocket, or a fake in tests. */
export type SocketLike = {
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
};

export type QueueWakeups = {
  /** Resolves after ms, or as soon as a message is queued, whichever comes first. */
  wait(ms: number): Promise<void>;
  close(): void;
};

/** Phoenix drops a socket that sends nothing for 60 s. */
const HEARTBEAT_MS = 25_000;
const RECONNECT_MS = [1_000, 5_000, 15_000, 60_000];
const TOPIC = "realtime:claude-session-queue";

/** Listens for new claude_session_messages rows and wakes whoever is waiting. */
export function queueWakeups({
  url,
  serviceRoleKey,
  log = () => {},
  connect = (address: string) =>
    new WebSocket(address) as unknown as SocketLike,
}: {
  url: string;
  serviceRoleKey: string;
  log?: (line: string) => void;
  connect?: (address: string) => SocketLike;
}): QueueWakeups {
  const address = `${url.replace(/^http/, "ws").replace(/\/$/, "")}/realtime/v1/websocket?apikey=${encodeURIComponent(serviceRoleKey)}&vsn=1.0.0`;
  let waiters: Array<() => void> = [];
  let closed = false;
  let failures = 0;
  let ref = 0;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let socket: SocketLike | null = null;

  /** Resolves every pending wait. */
  function wake() {
    const ready = waiters;
    waiters = [];
    for (const resolve of ready) {
      resolve();
    }
  }

  /** Sends one Phoenix frame; heartbeats go to the phoenix topic. */
  function send(event: string, payload: object) {
    socket?.send(
      JSON.stringify({
        topic: event === "heartbeat" ? "phoenix" : TOPIC,
        event,
        payload,
        ref: String(++ref),
      }),
    );
  }

  /** Opens the socket, joins the queue table and reconnects when it drops. */
  function open() {
    socket = connect(address);
    socket.onopen = () => {
      send("phx_join", {
        config: {
          postgres_changes: [
            {
              event: "INSERT",
              schema: "public",
              table: "claude_session_messages",
            },
          ],
        },
        access_token: serviceRoleKey,
      });
      heartbeat = setInterval(() => send("heartbeat", {}), HEARTBEAT_MS);
    };
    socket.onmessage = (event) => {
      const message = parse(event.data);
      if (message?.event === "phx_reply" && message.topic === TOPIC) {
        const ok = message.payload?.status === "ok";
        if (ok) {
          failures = 0;
        }
        log(
          ok
            ? "realtime: listening"
            : `realtime: join refused ${JSON.stringify(message.payload)}`,
        );
      }
      if (message?.event === "postgres_changes" && message.topic === TOPIC) {
        wake();
      }
    };
    socket.onerror = () => socket?.close();
    socket.onclose = () => {
      clearInterval(heartbeat);
      if (closed) {
        return;
      }
      const delay = RECONNECT_MS[Math.min(failures, RECONNECT_MS.length - 1)];
      failures += 1;
      log(
        `realtime: socket closed, reconnecting in ${delay / 1000}s (polling meanwhile)`,
      );
      reconnect = setTimeout(open, delay);
    };
  }

  open();

  return {
    wait: (ms) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(done, ms);
        function done() {
          clearTimeout(timer);
          waiters = waiters.filter((waiter) => waiter !== done);
          resolve();
        }
        waiters.push(done);
      }),
    close: () => {
      closed = true;
      clearInterval(heartbeat);
      clearTimeout(reconnect);
      socket?.close();
      wake();
    },
  };
}

/** A Phoenix frame, or null when the data is not one. */
function parse(
  data: unknown,
): { topic?: string; event?: string; payload?: { status?: string } } | null {
  if (typeof data !== "string") {
    return null;
  }
  try {
    const value: unknown = JSON.parse(data);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}
