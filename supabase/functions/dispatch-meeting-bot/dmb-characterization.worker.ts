/// <reference lib="webworker" />

import { dispatchMeetingBotDigest } from "./dmb-characterization-digest.ts";

interface DigestRequest {
  runs: number;
}

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = async (event: MessageEvent<DigestRequest>) => {
  try {
    const digest = await dispatchMeetingBotDigest(event.data.runs);
    self.postMessage({ ok: true, digest });
  } catch (error) {
    self.postMessage({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
