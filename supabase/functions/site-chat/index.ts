// Lilo's chat on the marketing site (aios.co.il), open to any visitor. Each turn: check the
// message, claim it against the limits (per conversation, per IP an hour, per org a day), ask the
// model with the public prompt and this conversation only, store the answer, and once Lilo has a
// name and an Israeli phone, create one lead in the site's org with the transcript and WhatsApp
// the owner. The org comes from site_sites, never from the request; no org data or tool is read.
import { corsHeaders } from "../_shared/cors.ts";
import { answerOrWait } from "../_shared/public-chat/answer-or-wait.ts";
import { publicChatProviders } from "../_shared/public-chat/providers.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { SITE_CHAT_MODEL } from "./limits.ts";
import { askLilo } from "./llm.ts";
import { type ChatTurn, checkTurn, hashIp, visitorIp } from "./request.ts";
import { offerOnboarding, visitorWords } from "./onboarding.ts";
import { saveLeadOnce } from "./save-lead.ts";
import { claimTurn, loadMessages, saveReply, siteTenantId } from "./store.ts";

/** What the visitor sees when a limit stops the chat. */
const LIMIT_REPLY: Record<string, string> = {
  session_limit:
    "השיחה הזאת הגיעה לאורך המקסימלי. אם השארתם פרטים, הצוות יחזור אליכם. אפשר גם לפתוח שיחה חדשה מאוחר יותר.",
  ip_limit: "נשלחו הרבה הודעות בזמן קצר. נסו שוב בעוד קצת.",
  daily_limit: "הצ'אט עמוס כרגע. אפשר לכתוב לנו בוואטסאפ, או לנסות שוב מחר.",
};
const BOT_REPLY = "תודה! נחזור אליכם בהקדם.";
const ERROR_REPLY = "משהו השתבש אצלי. נסו לשלוח שוב בעוד רגע.";
const WAIT_REPLY =
  "רגע, יש לי עיכוב קטן בצד שלי. מה שכתבתם נשמר, ואני חוזרת אליכם עוד רגע. אפשר לשלוח שוב בעוד דקה.";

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
  const tenantId = await siteTenantId(db);
  if (!tenantId) {
    console.error("site-chat not_configured: no site org");
    return reply({ error: "not_configured", reply: ERROR_REPLY }, 503);
  }

  const claim = await claimTurn(
    db,
    tenantId,
    turn,
    await hashIp(
      visitorIp(request),
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    ),
  );
  if (claim.status !== "ok") {
    console.warn(`site-chat limit ${claim.status}`);
    return reply(
      { error: claim.status, reply: LIMIT_REPLY[claim.status] },
      429,
    );
  }

  const { sessionId } = claim;
  const [providers, history] = await Promise.all([
    publicChatProviders(db, SITE_CHAT_MODEL),
    loadMessages(db, tenantId, sessionId),
  ]);
  const answer = await answerOrWait(db, tenantId, "site-chat", () =>
    askLilo(providers, history, tenantId),
  );
  if (!answer) {
    return reply({ reply: WAIT_REPLY, session_id: sessionId, retry: true });
  }
  await saveReply(db, tenantId, sessionId, answer.reply);
  const leadId = await saveLeadOnce(db, tenantId, sessionId, turn, answer);
  return reply({
    reply: answer.reply,
    session_id: sessionId,
    lead_saved: leadId !== null,
    ...(leadId
      ? await offerOnboarding(db, tenantId, leadId, {
          ...answer.lead,
          said: visitorWords(history),
        })
      : {}),
  });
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
