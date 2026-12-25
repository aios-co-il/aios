/**
 * An org's time-limited trial of the app on AIOS's own AI keys (`org_key_trials`). Every use is
 * taken from the org's daily limit before a key is handed out; an org with no running trial gets
 * nothing and stays on its own keys.
 */
import { serviceClient } from "../supabase-clients.ts";

export type KeyTrialUse = "chat" | "call" | "speech";

/** The one database call a claim makes. */
export type KeyTrialDb = {
  rpc(
    name: "claim_org_key_trial",
    args: { p_user_id: string; p_tenant_id?: string; p_use: KeyTrialUse },
  ): PromiseLike<{ data: string | null; error: { message: string } | null }>;
};

/**
 * Takes one use from the trial of the user's org (their active org without `tenantId`) and
 * returns that org, or null when there is none: not a member, no running trial, or today's limit
 * is used up. A failed claim, or a `tenantId` that isn't an id, counts as none.
 */
export async function claimKeyTrial(
  userId: string,
  use: KeyTrialUse,
  tenantId?: unknown,
  db: KeyTrialDb = serviceClient(),
): Promise<string | null> {
  const org = tenantId ?? undefined;
  if (org !== undefined && (typeof org !== "string" || !org)) {
    return null;
  }
  const { data, error } = await db.rpc("claim_org_key_trial", {
    p_user_id: userId,
    ...(org ? { p_tenant_id: org } : {}),
    p_use: use,
  });
  if (error) {
    console.error("[key-trial] claim failed", { use, error: error.message });
    return null;
  }
  return data;
}
