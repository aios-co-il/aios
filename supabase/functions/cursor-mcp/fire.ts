import { cursorFetch, parseAgentResponse } from "../_shared/cursor/client.ts";
import type { FireResult } from "./fire-result.ts";
import { getRepoUrl } from "../_shared/github-repo.ts";
import {
  cursorModelBody,
  resolveCodingCursorModel,
} from "../_shared/cursorCreativeModel.ts";
import { MAX_TEXT, STICKY_ENABLED } from "./config.ts";
import {
  clearStickyAgent,
  getStickyAgentId,
  saveStickyAgent,
} from "./sticky-agent.ts";
import { followUpStickyAgent } from "./sticky-follow-up.ts";

/** Create a brand-new Cursor Cloud Agent. */
async function createCursorAgent(
  apiKey: string,
  promptText: string,
  opts?: {
    name?: string;
    startingRef?: string;
  },
): Promise<FireResult> {
  const repoUrl = getRepoUrl();
  const startingRef =
    opts?.startingRef || Deno.env.get("CURSOR_STARTING_REF") || "develop";
  const envName = Deno.env.get("CURSOR_CLOUD_ENV_NAME") || "";
  const modelId = Deno.env.get("CURSOR_MODEL_ID") || "";
  const autoCreatePR =
    (Deno.env.get("CURSOR_AUTO_CREATE_PR") || "true").toLowerCase() !== "false";

  const body: Record<string, unknown> = {
    prompt: { text: promptText },
    autoCreatePR,
    name: (opts?.name || "Carmen → Cursor").slice(0, 100),
    model: cursorModelBody(resolveCodingCursorModel(modelId)),
  };
  if (envName) {
    body.env = { type: "cloud", name: envName };
  } else {
    body.repos = [{ url: repoUrl, startingRef }];
  }

  const resp = await cursorFetch(apiKey, "https://api.cursor.com/v1/agents", {
    method: "POST",
    body: JSON.stringify(body),
  });
  const raw = await resp.text();
  if (!resp.ok) {
    let detail = raw.slice(0, 500);
    try {
      detail =
        JSON.parse(raw)?.error?.message || JSON.parse(raw)?.message || detail;
    } catch {
      /* keep */
    }
    throw new Error(`Cursor agent create ${resp.status}: ${detail}`);
  }
  const parsed = parseAgentResponse(raw);
  console.log(
    `[cursor-mcp] new_background_agent action=create_agent id=${parsed.id}`,
  );
  return { ...parsed, reused: false };
}

/** Prefer sticky agent (history), else create new and remember it per tenant. */
export async function fireCursorAgent(
  promptText: string,
  opts?: {
    name?: string;
    startingRef?: string;
    tenantId?: string | null;
    /** Always open a new agent and leave the sticky pointer alone. */
    fresh?: boolean;
  },
): Promise<FireResult> {
  const apiKey = Deno.env.get("CURSOR_API_KEY") || "";
  if (!apiKey) {
    throw new Error("Cursor is not configured (set CURSOR_API_KEY secret).");
  }
  const text =
    promptText.length > MAX_TEXT ? promptText.slice(0, MAX_TEXT) : promptText;

  // Dev tasks get their own agent and PR. The sticky row doubles as the
  // Cursor Direct chat, so following up or re-pointing it would drop the
  // task into (or hijack) David's direct conversation.
  if (opts?.fresh) {
    return await createCursorAgent(apiKey, text, opts);
  }

  if (STICKY_ENABLED) {
    const stickyId = await getStickyAgentId(opts?.tenantId ?? null);
    if (stickyId) {
      const followed = await followUpStickyAgent(apiKey, stickyId, text);
      if (followed?.delivered) {
        console.log(
          `[cursor-mcp] coding_sticky_followup session_id=${stickyId}`,
        );
        await saveStickyAgent(
          opts?.tenantId ?? null,
          followed.id,
          followed.url,
        );
        return followed;
      }
      if (followed && followed.delivered === false) {
        // Sticky is mid-run. Open a parallel agent so the message is not dropped,
        // but do NOT steal the sticky pointer away from the live coding session.
        const created = await createCursorAgent(apiKey, text, opts);
        return {
          ...created,
          parallel: true,
          stickyUrl: followed.url,
        };
      }
      await clearStickyAgent(opts?.tenantId ?? null);
    }
  }

  const created = await createCursorAgent(apiKey, text, opts);
  await saveStickyAgent(opts?.tenantId ?? null, created.id, created.url);
  return created;
}

export function formatDispatchReply(kind: string, fired: FireResult): string {
  if (fired.parallel) {
    return (
      `✅ Sticky Cursor session is mid-run so this ${kind} was opened in a PARALLEL agent (message was delivered there, not dropped).\n` +
      `Parallel session: ${fired.url}\n` +
      (fired.stickyUrl
        ? `Original sticky (still busy): ${fired.stickyUrl}\n`
        : "") +
      `To talk inside the live sticky chat, use reply_to_cursor_session when that run is idle.`
    );
  }
  return (
    `✅ Sent your ${kind} to Cursor` +
    (fired.reused
      ? ` (same sticky agent — history preserved)`
      : ` (new sticky agent for this tenant)`) +
    `. A Cloud Agent session is now running on it.\n` +
    `Session: ${fired.url}`
  );
}
