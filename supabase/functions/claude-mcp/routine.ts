import { z } from "npm:zod@3.25.76";
import { ANTHROPIC_BETA, ANTHROPIC_VERSION, MAX_TEXT } from "./config.ts";

// Fire a Claude Code routine session and return its public session URL.
/** Fire a Claude Code routine and return its session link. */
export async function fireRoutine(
  routineId: string,
  token: string,
  text: string,
): Promise<string> {
  const body = text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text;
  const resp = await fetch(
    `https://api.anthropic.com/v1/claude_code/routines/${routineId}/fire`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "anthropic-version": ANTHROPIC_VERSION,
        "anthropic-beta": ANTHROPIC_BETA,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: body }),
    },
  );
  const raw = await resp.text();
  if (!resp.ok) {
    let detail = raw.slice(0, 500);
    try {
      detail = JSON.parse(raw)?.error?.message || detail;
    } catch {
      /* keep raw */
    }
    throw new Error(`Claude routine fire ${resp.status}: ${detail}`);
  }
  let data: unknown = {};
  try {
    data = JSON.parse(raw);
  } catch {
    /* ignore */
  }
  const reply = routineReply.parse(data);
  return (
    reply.claude_code_session_url ||
    reply.claude_code_session_id ||
    "(session created)"
  );
}

export function resolveRoutine(kind: "dev" | "general"): {
  id: string;
  token: string;
} {
  const generalId = Deno.env.get("CLAUDE_ROUTINE_ID") || "";
  const generalToken = Deno.env.get("CLAUDE_ROUTINE_TOKEN") || "";
  if (kind === "dev") {
    return {
      id: Deno.env.get("CLAUDE_DEV_ROUTINE_ID") || generalId,
      token: Deno.env.get("CLAUDE_DEV_ROUTINE_TOKEN") || generalToken,
    };
  }
  return { id: generalId, token: generalToken };
}

const routineReply = z
  .object({
    claude_code_session_url: z.string().optional().catch(undefined),
    claude_code_session_id: z.string().optional().catch(undefined),
  })
  .catch({});
