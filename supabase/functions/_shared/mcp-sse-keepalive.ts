/** Long-lived GET SSE stream for Streamable HTTP MCP clients. */
export function mcpSseKeepaliveStream(
  req: Request,
  onCloseMs = 120_000,
): ReadableStream<Uint8Array> {
  let stopKeepalive: (() => void) | null = null;
  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      let closed = false;
      const cleanup = () => {
        if (closed) {
          return;
        }
        closed = true;
        clearInterval(timer);
        clearTimeout(closer);
      };
      stopKeepalive = cleanup;
      const ping = () => {
        if (closed) {
          return;
        }
        try {
          controller.enqueue(enc.encode(": keepalive\n\n"));
        } catch {
          cleanup();
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      };
      ping();
      const timer = setInterval(ping, 15000);
      const closer = setTimeout(() => {
        cleanup();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }, onCloseMs);
    },
    cancel() {
      stopKeepalive?.();
    },
  });
  req.signal.addEventListener("abort", () => {
    stopKeepalive?.();
    void stream.cancel();
  });
  return stream;
}
