/** A download passed on chunk by chunk, so a file on its way to Storage never sits in memory. */
import type { PictureFetchRefusal } from "../carmen/whatsapp-picture/fetch.ts";

/** A file on its way: `state` holds the bytes passed on so far, and why its source stopped early. */
export type CappedFile = {
  stream: ReadableStream<Uint8Array>;
  state: { size: number; refusal: PictureFetchRefusal | null };
  /** Ends the download, for an upload that stopped before reading it all. */
  close(): Promise<void>;
};

/**
 * `body` as a stream that reads a chunk only when the next one is asked for. It fails, and
 * `state.refusal` says why, once the body runs past `max` bytes or its download breaks.
 */
export function cappedStream(
  body: ReadableStream<Uint8Array>,
  max: number,
): CappedFile {
  const reader = body.getReader();
  const state: CappedFile["state"] = { size: 0, refusal: null };
  const stream = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        let next: ReadableStreamReadResult<Uint8Array>;
        try {
          next = await reader.read();
        } catch (cause) {
          state.refusal = "download_failed";
          controller.error(cause);
          return;
        }
        if (next.done) {
          controller.close();
          return;
        }
        state.size += next.value.length;
        if (state.size > max) {
          state.refusal = "too_large";
          controller.error(new Error("file is over the size limit"));
          await reader.cancel();
          return;
        }
        controller.enqueue(next.value);
      },
      cancel: (reason) => reader.cancel(reason),
    },
    { highWaterMark: 0 },
  );

  return {
    stream,
    state,
    // A download that already failed rejects its cancel; its refusal is in the state.
    close: () => reader.cancel().catch(() => undefined),
  };
}
