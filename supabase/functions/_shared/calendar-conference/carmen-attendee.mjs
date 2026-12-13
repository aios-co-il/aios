/** The email to invite as Carmen, per tenant. */

import { isCarmenName } from "../carmen/brain-access.ts";
import { normalizeEmail } from "./attendees.mjs";

/**
 * A campaigner's email by the org's own name for its assistant, when the org renamed it.
 * Uses `ilike`, which takes the name as a value, so its characters cannot change the filter.
 */
async function findCampaignerEmailByName(supabase, tenantId, assistantName) {
  const name = String(assistantName || "").trim();
  if (!name || isCarmenName(name)) {
    return { email: null, error: null };
  }
  const { data, error } = await supabase
    .from("campaigners")
    .select("email, name")
    .eq("tenant_id", tenantId)
    .ilike("name", `%${name.replace(/[%_\\]/g, "\\$&")}%`)
    .not("email", "is", null)
    .limit(5);
  if (error) {
    return { email: null, error: error.message };
  }
  const hit = (data || []).find((row) => normalizeEmail(row.email));
  return { email: hit ? normalizeEmail(hit.email) : null, error: null };
}

/**
 * The email to invite as Carmen: the explicit argument, the env default, else a team member
 * (campaigner) with an email named as the org calls its assistant (`assistantName`, AIO-592),
 * else one named like Carmen.
 */
export async function resolveCarmenAttendeeEmail(
  supabase,
  tenantId,
  explicitEmail,
  assistantName,
) {
  const fromArg = normalizeEmail(explicitEmail);
  if (fromArg) {
    return { email: fromArg, source: "argument" };
  }

  const envEmail = normalizeEmail(
    (typeof Deno !== "undefined" && Deno.env?.get?.("CARMEN_CALENDAR_EMAIL")) ||
      "",
  );
  if (envEmail) {
    return { email: envEmail, source: "env" };
  }

  if (!supabase || !tenantId) {
    return {
      email: null,
      source: null,
      error:
        "לא נמצא מייל לכרמן — העבירי carmen_email או חברי קמפיינר בשם כרמן עם מייל.",
    };
  }

  const renamed = await findCampaignerEmailByName(
    supabase,
    tenantId,
    assistantName,
  );
  if (renamed.error) {
    return {
      email: null,
      source: null,
      error: `חיפוש מייל כרמן נכשל: ${renamed.error}`,
    };
  }
  if (renamed.email) {
    return { email: renamed.email, source: "campaigner" };
  }
  const { data, error } = await supabase
    .from("campaigners")
    .select("email, name")
    .eq("tenant_id", tenantId)
    .or("name.ilike.%כרמן%,name.ilike.%carmen%")
    .not("email", "is", null)
    .limit(5);
  if (error) {
    return {
      email: null,
      source: null,
      error: `חיפוש מייל כרמן נכשל: ${error.message}`,
    };
  }
  const hit = (data || []).find((row) => normalizeEmail(row.email));
  if (hit) {
    return { email: normalizeEmail(hit.email), source: "campaigner" };
  }
  return {
    email: null,
    source: null,
    error:
      "לא נמצא מייל לכרמן בטננט. הוסיפי carmen_email בכלי, או קמפיינר בשם כרמן עם כתובת מייל. בינתיים אפשר לצרף אותה כבוט עם join_meeting_for_client אחרי שיש conference_url.",
  };
}
