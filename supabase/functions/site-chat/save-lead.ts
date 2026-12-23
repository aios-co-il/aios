import type { DbClient } from "../_shared/supabase-clients.ts";
import { alertOwner } from "./alert.ts";
import { readyLead, sendLead, transcriptText } from "./lead.ts";
import type { LiloAnswer } from "./llm.ts";
import type { ChatTurn } from "./request.ts";
import { claimLead, finishLead, loadMessages } from "./store.ts";

/**
 * Creates the conversation's lead the first time Lilo's answer carries a usable one, and alerts
 * the owner while the org is under its daily alert cap. A refused claim (repeat phone, too many
 * from one IP) is logged; a failed send frees the claim so the next turn retries; a failed alert
 * is logged. Returns the new lead's id; for a phone the chat already sent, the lead it made then,
 * so the visitor can still start the onboarding; null when no lead came of this turn.
 */
export async function saveLeadOnce(
  db: DbClient,
  tenantId: string,
  sessionId: string,
  turn: ChatTurn,
  answer: LiloAnswer,
): Promise<string | null> {
  const lead = readyLead(answer.lead);
  if (!lead) {
    return null;
  }
  const claim = await claimLead(db, tenantId, sessionId, lead.phone);
  if (claim.status === "duplicate") {
    console.warn(`site-chat lead duplicate session=${sessionId}`);
    return await earlierLeadId(db, tenantId, lead.phone);
  }
  if (claim.status !== "ok") {
    if (claim.status !== "already") {
      console.warn(`site-chat lead ${claim.status} session=${sessionId}`);
    }
    return null;
  }
  let leadId: string | null;
  try {
    const transcript = transcriptText(
      await loadMessages(db, tenantId, sessionId, 200),
    );
    leadId = await sendLead(tenantId, lead, transcript, turn.page, {
      fetch,
      supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
      crmIntakeSecret: Deno.env.get("WEBHOOK_LEAD_INTAKE_SECRET") ?? "",
    });
  } catch (error) {
    await finishLead(db, tenantId, sessionId, null, false);
    console.error(
      `site-chat lead failed session=${sessionId}:`,
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
  await finishLead(db, tenantId, sessionId, leadId, true);
  console.log(`site-chat lead sent session=${sessionId} lead=${leadId}`);
  if (!claim.alert) {
    console.warn(
      `site-chat lead alert skipped: daily cap session=${sessionId}`,
    );
    return leadId ?? "";
  }
  await alertOwner(db, tenantId, lead).catch((error) =>
    console.error(
      "site-chat lead alert failed:",
      error instanceof Error ? error.message : String(error),
    ),
  );
  return leadId ?? "";
}

/** The lead an earlier conversation of this org sent for `phone`, newest first; null when none. */
async function earlierLeadId(
  db: DbClient,
  tenantId: string,
  phone: string,
): Promise<string | null> {
  const { data, error } = await db
    .from("site_chat_sessions")
    .select("lead_id")
    .eq("tenant_id", tenantId)
    .eq("lead_phone", phone)
    .not("lead_id", "is", null)
    .order("lead_claimed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error(`site-chat earlier lead lookup failed: ${error.message}`);
    return null;
  }
  return data?.lead_id ?? null;
}
