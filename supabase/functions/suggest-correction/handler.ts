import { z } from "npm:zod@3.25.76";
import { json } from "../_shared/http/cors-json.ts";
import { MAX_SUGGESTION_CHARS, type SuggestionAnswer } from "./contract.ts";

const requestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_SUGGESTION_CHARS),
  tenant_id: z.string().uuid().nullish(),
});

export type SuggestionDeps = {
  caller: (authorization: string) => Promise<{ id: string } | null>;
  /** The organization the user writes in, checked for membership. */
  tenantOf: (
    userId: string,
    requested?: string | null,
  ) => Promise<string | undefined>;
  enabled: (tenantId: string) => boolean;
  withinDailyLimit: (tenantId: string) => Promise<boolean>;
  correct: (text: string, tenantId: string) => Promise<string>;
};

/** Answers one text with its fixed version, for a member of an organization that has suggestions. */
export async function handleSuggestion(
  request: Request,
  deps: SuggestionDeps,
): Promise<Response> {
  const caller = await deps.caller(request.headers.get("Authorization") ?? "");
  if (!caller) {
    return json({ error: "unauthorized" }, 401);
  }
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return json({ error: "invalid_request" }, 400);
  }

  const { text, tenant_id } = body.data;
  const tenantId = await deps.tenantOf(caller.id, tenant_id);
  if (!tenantId) {
    return json({ error: "tenant_membership_required" }, 403);
  }
  if (!deps.enabled(tenantId)) {
    return answer({ enabled: false, suggestion: null });
  }
  if (!(await deps.withinDailyLimit(tenantId))) {
    console.warn("[suggest-correction] daily limit reached", { tenantId });
    return json({ error: "daily_limit_reached" }, 429);
  }

  const corrected = await deps.correct(text, tenantId);
  const changed = lettersOf(corrected) !== lettersOf(text);
  return answer({ enabled: true, suggestion: changed ? corrected : null });
}

function answer(body: SuggestionAnswer): Response {
  return json(body);
}

/** The text without punctuation and spacing, whose changes alone are not worth a suggestion. */
function lettersOf(text: string): string {
  return text
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
