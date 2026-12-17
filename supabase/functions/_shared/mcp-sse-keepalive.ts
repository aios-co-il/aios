/**
 * Long-lived GET SSE stream for Streamable HTTP MCP clients. Deno.serve holds
 * the stream's reader, so a disconnect must only stop the timers and close the
 * controller; cancelling the locked stream throws.
 */
export function mcpSseKeepaliveStream(
  req: Request,
  closeAfterMs = 120_000,
): ReadableStream<Uint8Array> {
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const enc = new TextEncoder();
      let closed = false;
      const close = () => {
        if (closed) {
          return;
        }
        closed = true;
        clearInterval(timer);
        clearTimeout(closer);
        try {
          controller.close();
        } catch {
          /* already closed or cancelled */
        }
      };
      const ping = () => {
        if (closed) {
          return;
        }
        try {
          controller.enqueue(enc.encode(": keepalive\n\n"));
        } catch {
          close();
        }
      };
      const timer = setInterval(ping, 15_000);
      // Edge functions time out; close gracefully before the hard limit.
      const closer = setTimeout(close, closeAfterMs);
      stop = close;
      ping();
    },
    cancel() {
      stop();
    },
  });
  if (req.signal.aborted) {
    stop();
  } else {
    req.signal.addEventListener("abort", () => stop(), { once: true });
  }
  return stream;
}
