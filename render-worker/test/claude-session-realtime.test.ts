import { afterEach, describe, expect, test, vi } from "vitest";
import {
  queueWakeups,
  type SocketLike,
} from "../src/claude-session/realtime.ts";

/** A socket that records what the worker sends and lets the test push frames. */
function fakeSocket() {
  const sent: Array<{
    topic: string;
    event: string;
    payload: { config?: { postgres_changes?: unknown } };
  }> = [];
  const socket: SocketLike = {
    send: (data) => sent.push(JSON.parse(data)),
    close: () => socket.onclose?.(),
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
  };
  /** Delivers one frame to the worker. */
  function push(frame: object) {
    socket.onmessage?.({ data: JSON.stringify(frame) });
  }
  return { socket, sent, push };
}

/** The wake-ups over fake sockets, one per connection the module opens. */
function wakeupsOverFakes() {
  const sockets: Array<ReturnType<typeof fakeSocket>> = [];
  const addresses: Array<string> = [];
  const wakeups = queueWakeups({
    url: "https://ref.supabase.co",
    serviceRoleKey: "service key",
    connect: (address) => {
      addresses.push(address);
      const fake = fakeSocket();
      sockets.push(fake);
      return fake.socket;
    },
  });
  return { wakeups, sockets, addresses };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("queueWakeups", () => {
  test("joins the queue table's inserts on the project's Realtime socket", () => {
    const { wakeups, sockets, addresses } = wakeupsOverFakes();
    sockets[0].socket.onopen?.();

    expect(addresses).toEqual([
      "wss://ref.supabase.co/realtime/v1/websocket?apikey=service%20key&vsn=1.0.0",
    ]);
    expect(sockets[0].sent[0].event).toBe("phx_join");
    expect(sockets[0].sent[0].payload.config?.postgres_changes).toEqual([
      { event: "INSERT", schema: "public", table: "claude_session_messages" },
    ]);
    wakeups.close();
  });

  test("a queued message ends the wait before the poll interval", async () => {
    vi.useFakeTimers();
    const { wakeups, sockets } = wakeupsOverFakes();
    let woke = false;
    const waiting = wakeups.wait(60_000).then(() => {
      woke = true;
    });

    sockets[0].push({
      topic: "realtime:claude-session-queue",
      event: "postgres_changes",
      payload: {},
    });
    await waiting;

    expect(woke).toBe(true);
    wakeups.close();
  });

  test("without events the wait ends at the poll interval", async () => {
    vi.useFakeTimers();
    const { wakeups } = wakeupsOverFakes();
    const waiting = wakeups.wait(2_000);

    await vi.advanceTimersByTimeAsync(2_000);

    await expect(waiting).resolves.toBeUndefined();
    wakeups.close();
  });

  test("a dropped socket reconnects, and a closed one does not", async () => {
    vi.useFakeTimers();
    const { wakeups, sockets } = wakeupsOverFakes();

    sockets[0].socket.close();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sockets).toHaveLength(2);

    wakeups.close();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sockets).toHaveLength(2);
  });
});
