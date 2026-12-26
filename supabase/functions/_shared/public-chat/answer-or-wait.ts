// The models' answer, or null when none could answer: the visitor then gets a polite "back in a
// moment" reply (their message is already saved), and the org's owner gets a throttled alert,
// sent in the background so the reply is not held up by WhatsApp.
import type { DbClient } from "../supabase-clients.ts";
import { ModelsUnavailable } from "./json-chat.ts";
import { alertModelOutage } from "./outage-alert.ts";

/** Runs `ask`; on ModelsUnavailable alerts the owner and returns null. Other errors are thrown. */
export async function answerOrWait<T>(
  db: DbClient,
  tenantId: string,
  source: string,
  ask: () => Promise<T>,
  alert: typeof alertModelOutage = alertModelOutage,
): Promise<T | null> {
  try {
    return await ask();
  } catch (error) {
    if (!(error instanceof ModelsUnavailable)) {
      throw error;
    }
    console.error(`[public-chat] ${source}: ${error.message}`);
    await inBackground(alert(db, tenantId, source, error.failures));
    return null;
  }
}

/** Runs `task` after the response when the edge runtime allows it, else waits for it. */
function inBackground(task: Promise<void>): Promise<void> | void {
  const runtime = (
    globalThis as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }
  ).EdgeRuntime;
  if (runtime?.waitUntil) {
    runtime.waitUntil(task);
    return;
  }
  return task;
}
