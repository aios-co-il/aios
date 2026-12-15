import type { RealtimeCallbacks } from "./realtimeTypes";

/**
 * Runs one of the session's tools (ask_carmen, save_pronunciation) and returns its output,
 * or null for a tool this client does not handle.
 */
export async function runTool(
  name: string,
  rawArgs: string,
  cb: RealtimeCallbacks,
): Promise<string | null> {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(rawArgs) ?? {};
  } catch {
    console.warn("[realtime] malformed tool arguments", name);
  }
  function text(key: string) {
    return typeof args[key] === "string" ? (args[key] as string) : "";
  }
  if (name === "ask_carmen") {
    return cb.onToolCall(text("question"));
  }
  if (name === "save_pronunciation") {
    return cb.onSavePronunciation(text("term"), text("spoken"));
  }
  return null;
}
