import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import { resolveTenantId } from "./agent-profile.ts";

/** Why a call may not run on the org key; the app shows `message` as it is. */
export type OrgKeyRefusal = { error: string; message: string };

const PERSONAL_KEY_REQUIRED: OrgKeyRefusal = {
  error: "personal_key_required",
  message: "כדי להשתמש בכרמן יש להזין API key אישי של OpenAI בפרופיל שלך",
};

const DAILY_CALLS_USED_UP: OrgKeyRefusal = {
  error: "daily_calls_used_up",
  message:
    "נגמרה מכסת השיחות הקוליות להיום. היא מתחדשת בלילה, ובינתיים אפשר לכתוב בצ'אט.",
};

/**
 * What to tell a caller who was refused the org key: that today's calls are used up when their
 * org is on a key trial that ran out for today, else that a personal key is needed.
 */
export async function orgKeyRefusal(
  userId: string,
  requestedTenantId: unknown,
  db: DbClient = serviceClient(),
  now: Date = new Date(),
): Promise<OrgKeyRefusal> {
  try {
    const tenantId = await claimedTenantId(db, userId, requestedTenantId);
    return tenantId && (await callsUsedUp(db, tenantId, now))
      ? DAILY_CALLS_USED_UP
      : PERSONAL_KEY_REQUIRED;
  } catch (e) {
    console.error(
      "[carmen-realtime-session] key trial read failed",
      e instanceof Error ? e.message : e,
    );
    return PERSONAL_KEY_REQUIRED;
  }
}

/** The org `claim_org_key_trial` looks at: the requested one, else the active one, if the caller is in it. */
async function claimedTenantId(
  db: DbClient,
  userId: string,
  requestedTenantId: unknown,
): Promise<string | null> {
  if (requestedTenantId != null) {
    return resolveTenantId(db, userId, requestedTenantId);
  }
  const { data, error } = await db
    .from("user_active_tenant")
    .select("tenant_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(`user_active_tenant: ${error.message}`);
  }
  return data ? resolveTenantId(db, userId, data.tenant_id) : null;
}

/** Did the org's running trial reach its calls for today (UTC, as `claim_org_key_trial` counts)? */
async function callsUsedUp(
  db: DbClient,
  tenantId: string,
  now: Date,
): Promise<boolean> {
  const { data: trial, error } = await db
    .from("org_key_trials")
    .select("calls_per_day, expires_at")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw new Error(`org_key_trials: ${error.message}`);
  }
  if (!trial || trial.calls_per_day < 1 || new Date(trial.expires_at) <= now) {
    return false;
  }
  const { data: usage, error: usageError } = await db
    .from("org_key_trial_usage")
    .select("use_count")
    .eq("tenant_id", tenantId)
    .eq("usage_date", now.toISOString().slice(0, 10))
    .eq("use_kind", "call")
    .maybeSingle();
  if (usageError) {
    throw new Error(`org_key_trial_usage: ${usageError.message}`);
  }
  return (usage?.use_count ?? 0) >= trial.calls_per_day;
}
