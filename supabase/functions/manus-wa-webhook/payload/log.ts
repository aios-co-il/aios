import type { Json } from "../../_shared/database.types.ts";
import type { ManusPayload } from "./types.ts";

/** Diagnostic: log top-level shape so we can see exactly what Manus sends. */
export function logRawShape(outer: Record<string, Json>): void {
  try {
    console.log(
      "[manus-wa] raw keys=",
      Object.keys(outer || {}).join(","),
      "preview=",
      JSON.stringify(outer).slice(0, 800),
    );
  } catch {
    // Diagnostic logging must not prevent processing the webhook payload.
  }
}

/** Logs the event the line received, before it is handled. */
export function logEvent(payload: ManusPayload, instanceId: Json): void {
  console.log(
    "[manus-wa] event=",
    payload.event,
    "instance=",
    instanceId,
    "from=",
    payload.from,
    "to=",
    payload.to,
    "fromMe=",
    payload.fromMe,
    "direction=",
    payload.direction,
    "bodyPreview=",
    String(payload.body || "").slice(0, 80),
  );
}
