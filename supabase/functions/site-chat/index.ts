// Lilo's chat on the marketing site (aios.co.il), open to any visitor. Each turn: check the
// message, claim it against the limits (per conversation, per IP an hour, per org a day), ask the
// model with the public prompt and this conversation only, store the answer, and once Lilo has a
// name and an Israeli phone, create one lead in the site's org with the transcript and WhatsApp
// the owner. The org comes from site_sites, never from the request; no org data or tool is read.
import { resolveOpenAIKey } from "../_shared/ai.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { serviceClient, type DbClient } from "../_shared/supabase-clients.ts";
import { alertOwner } from "./alert.ts";
import { readyLead, sendLead, transcriptText } from "./lead.ts";
import { askLilo, type LiloAnswer } from "./llm.ts";
import { checkTurn, hashIp, visitorIp, type ChatTurn } from "./request.ts";
import {
  claimLead,
  claimTurn,
  finishLead,
  loadMessages,
  saveReply,
  siteTenantId,
} from "./store.ts";

/** What the visitor sees when a limit stops the chat. */
const LIMIT_REPLY: Record<string, string> = {
  session_limit:
    "השיחה הזאת הגיעה לאורך המקסימלי. אם השארתם פרטים, הצוות יחזור אליכם. אפשר גם לפתוח שיחה חדשה מאוחר יותר.",
  ip_limit: "נשלחו הרבה הודעות בזמן קצר. נסו שוב בעוד קצת.",
  daily_limit:
    "הצ'אט עמוס כרגע. השאירו שם וטלפון בהודעה אחת והצוות יחזור אליכם, או נסו שוב מחר.",
};
const BOT_REPLY = "תודה! נחזור אליכם בהקדם.";
const ERROR_REPLY = "משהו השתבש אצלי. נסו לשלוח שוב בעוד רגע.";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }

  const check = checkTurn(await request.json().catch(() => null));
  if (!check.ok) {
    if (check.reason === "spam") {
      console.warn(`site-chat spam_${check.spam}`);
      return reply({ reply: BOT_REPLY, session_id: null });
    }
    console.warn(`site-chat rejected ${check.reason}`);
    return reply({ error: check.reason }, 400);
  }

  try {
    return await handleTurn(request, check.turn);
  } catch (error) {
    console.error(
      "site-chat failed:",
      error instanceof Error ? error.message : String(error),
    );
    return reply({ error: "failed", reply: ERROR_REPLY }, 500);
  }
});

/** One visitor turn after its body passed the checks. */
async function handleTurn(request: Request, turn: ChatTurn): Promise<Response> {
  const db = serviceClient();
  const [tenantId, apiKey] = await Promise.all([
    siteTenantId(db),
    resolveOpenAIKey(),
  ]);
  if (!tenantId || !apiKey) {
    console.error(
      `site-chat not_configured site=${!!tenantId} model_key=${!!apiKey}`,
    );
    return reply({ error: "not_configured", reply: ERROR_REPLY }, 503);
  }

  const claim = await claimTurn(
    db,
    tenantId,
    turn,
    await hashIp(visitorIp(request)),
  );
  if (claim.status !== "ok") {
    console.warn(`site-chat limit ${claim.status}`);
    return reply(
      { error: claim.status, reply: LIMIT_REPLY[claim.status] },
      429,
    );
  }

  const { sessionId } = claim;
  const answer = await askLilo(
    apiKey,
    await loadMessages(db, tenantId, sessionId),
    tenantId,
  );
  await saveReply(db, tenantId, sessionId, answer.reply);
  const leadSaved = await saveLeadOnce(db, tenantId, sessionId, turn, answer);
  return reply({
    reply: answer.reply,
    session_id: sessionId,
    lead_saved: leadSaved,
  });
}

/**
 * Creates the conversation's lead the first time Lilo's answer carries a usable one, and alerts
 * the owner. A failed send frees the claim so the next turn retries; a failed alert is logged.
 */
async function saveLeadOnce(
  db: DbClient,
  tenantId: string,
  sessionId: string,
  turn: ChatTurn,
  answer: LiloAnswer,
): Promise<boolean> {
  const lead = readyLead(answer.lead);
  if (!lead || !(await claimLead(db, tenantId, sessionId))) {
    return false;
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
    return false;
  }
  await finishLead(db, tenantId, sessionId, leadId, true);
  console.log(`site-chat lead sent session=${sessionId} lead=${leadId}`);
  await alertOwner(db, tenantId, lead).catch((error) =>
    console.error(
      "site-chat lead alert failed:",
      error instanceof Error ? error.message : String(error),
    ),
  );
  return true;
}

/** A JSON response with CORS headers that is never cached. */
function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
