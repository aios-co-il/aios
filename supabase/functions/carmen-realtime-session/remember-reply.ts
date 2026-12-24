import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import {
  type RememberOutcome,
  rememberForOwner,
} from "../_shared/carmen/remember-for-owner.ts";
import { sha256Hex } from "../_shared/onboarding/token.ts";
import { jerusalemTime } from "../_shared/project-routes/prompt-memory.ts";
import { resolveTenantId } from "./agent-profile.ts";

/** The HTTP status and JSON body for the app; `saved` is true only when the item is stored. */
export type RememberReply = {
  status: number;
  body: { saved: boolean; reason?: string };
};

// The rest of the memory's 1000 characters goes to the opening words.
const MAX_WORDS = 900;

const STATUS: Record<RememberOutcome, number> = {
  saved: 200,
  no_projects: 200,
  failed: 500,
};

/**
 * What the user asked to remember during a call (`{ remember: "<their words>", tenant_id }`),
 * kept for good in the memory their projects and Carmen read. The org is the one they sent, once
 * they are found to belong to it (`resolveTenantId`). The same words are kept once.
 */
export async function rememberReply(
  callerId: string,
  requestedTenantId: unknown,
  words: unknown,
  db: DbClient = serviceClient(),
  now: Date = new Date(),
): Promise<RememberReply> {
  const said = typeof words === "string" ? words.trim() : "";
  if (!said || said.length > MAX_WORDS) {
    return { status: 400, body: { saved: false, reason: "bad_words" } };
  }
  const tenantId = await resolveTenantId(db, callerId, requestedTenantId);
  if (!tenantId) {
    return {
      status: 403,
      body: { saved: false, reason: "tenant_not_allowed" },
    };
  }

  const outcome = await rememberForOwner(
    db,
    { tenantId, userId: callerId },
    {
      scope: "long",
      key: `said.${(await sha256Hex(said)).slice(0, 16)}`,
      content: `המשתמש ביקש בשיחה קולית לזכור (${jerusalemTime(now.toISOString())}): ${said}`,
    },
  );
  return {
    status: STATUS[outcome],
    body:
      outcome === "saved" ? { saved: true } : { saved: false, reason: outcome },
  };
}
