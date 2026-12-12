import { completeSession } from "../store.ts";
import { sessionLeftOpen } from "../claude-session.ts";
import {
  recordOpenedCloudSession,
  type SessionScope,
} from "../claude-session-store.ts";
import type { DbClient } from "../../supabase-clients.ts";

/** Starts a new cloud session through the routine and returns its URL ("" when none came back). */
export async function openClaudeSession(args: {
  sb: DbClient;
  scope: SessionScope;
  sessionId: string;
  routineId: string;
  routineToken: string;
  /** False for a one-off prompt: its session must not take the conversation's next message. */
  reusable: boolean;
  prompt: string;
}): Promise<string> {
  const resp = await fetch(
    `https://api.anthropic.com/v1/claude_code/routines/${args.routineId}/fire`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${args.routineToken}`,
        "anthropic-version": "2023-06-01",
        "anthropic-beta":
          Deno.env.get("CLAUDE_ROUTINE_BETA") ||
          "experimental-cc-routine-2026-04-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: args.prompt.slice(0, 65_536) }),
    },
  );
  const raw = await resp.text();
  if (!resp.ok) {
    await completeSession(args.sb, args.sessionId, "failed");
    throw new Error(`Claude routine fire ${resp.status}: ${raw.slice(0, 300)}`);
  }
  const fire = parseRoutineFire(raw);
  const cloudSessionId = sessionLeftOpen(fire, { oneOff: !args.reusable });
  if (cloudSessionId) {
    // The session is already running; without this record the next message only starts a new one.
    await recordOpenedCloudSession(args.sb, args.scope, cloudSessionId).catch(
      (error) => console.error("[claude-session]", error),
    );
  }
  const url = fire.claude_code_session_url || fire.claude_code_session_id;
  return typeof url === "string" ? url : "";
}

/** The routine fire answer; {} when it is not a JSON object. */
function parseRoutineFire(raw: string): {
  claude_code_session_id?: unknown;
  claude_code_session_url?: unknown;
} {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
