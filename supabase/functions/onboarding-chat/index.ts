// The onboarding chat: a business owner opens /onboarding/<token> and a separate bot asks the org's
// questions (onboarding_question_sets) one at a time. Public, so the token is the only key: its
// hash finds one link, and that row gives the org, the client or lead and the questions. An open
// link first asks the visitor's details and binds itself to the card with his phone, or to a new
// lead (contact.ts). Links he sends go to the card's links as they come (links.ts). When
// all are answered, the answers go on the card and, for a client, to marketing as a work item.
import { corsHeaders } from "../_shared/cors.ts";
import { isToken, sha256Hex } from "../_shared/onboarding/token.ts";
import { answerOrWait } from "../_shared/public-chat/answer-or-wait.ts";
import { publicChatProviders } from "../_shared/public-chat/providers.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { openQuestionKeys, type QuestionSet } from "./config.ts";
import { bindOpenLink, dropBadPhone, linkQuestions } from "./contact.ts";
import { finishOnboarding } from "./finish.ts";
import { MAX_MESSAGE_CHARS, MAX_TURNS, ONBOARDING_MODEL } from "./limits.ts";
import { saveCardLinks, visitorLinks } from "./links.ts";
import { askOnboarding } from "./llm.ts";
import { greetedIntro } from "./prompt.ts";
import { turnEnd } from "./turn-end.ts";
import { voiceResponse } from "./voice.ts";
import {
  claimTurn,
  loadLink,
  loadMessages,
  saveAnswers,
  saveReply,
} from "./store.ts";

const DONE_REPLY = "תודה רבה! קיבלנו את כל התשובות, והצוות כבר עובד עליהן.";
const LIMIT_REPLY = "השיחה ארוכה מאוד. הצוות יחזור אליך להשלים את מה שחסר.";
const ERROR_REPLY = "משהו השתבש אצלי. נסה לשלוח שוב בעוד רגע.";
const WAIT_REPLY =
  "רגע, יש לי עיכוב קטן בצד שלי. מה שכתבת נשמר, ואני חוזרת אליך עוד רגע. אפשר לשלוח שוב בעוד דקה.";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }
  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
    message?: unknown;
    audio?: unknown;
    mime_type?: unknown;
  } | null;
  if (!isToken(body?.token)) {
    return reply({ error: "not_found" }, 404);
  }
  if (typeof body.audio === "string") {
    const voice = await voiceResponse(body.token, body.audio, body.mime_type);
    return reply(voice.body, voice.status);
  }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length > MAX_MESSAGE_CHARS) {
    return reply({ error: "too_long" }, 400);
  }
  try {
    return await handle(await sha256Hex(body.token), message);
  } catch (error) {
    console.error(
      "onboarding-chat failed:",
      error instanceof Error ? error.message : String(error),
    );
    return reply({ error: "failed", reply: ERROR_REPLY }, 500);
  }
});

/** Opening the page (no message) returns the conversation; a message gets Lilo's next turn. */
async function handle(tokenHash: string, message: string): Promise<Response> {
  const db = serviceClient();
  const link = await loadLink(db, tokenHash);
  const set = link ? linkQuestions(link) : null;
  if (!link || !set) {
    return reply({ error: "not_found" }, 404);
  }
  if (link.expired && link.status === "open") {
    return reply({ error: "expired" }, 410);
  }

  if (!message) {
    let messages = await loadMessages(db, link.tenantId, link.id);
    if (messages.length === 0 && set.intro) {
      const intro = greetedIntro(link.known.name, set.intro);
      await saveReply(db, link.tenantId, link.id, intro);
      messages = [{ role: "lilo", content: intro }];
    }
    return reply({
      messages,
      done: link.status === "done",
      closing: set.closing,
      progress: progress(set, link.answers),
    });
  }

  const claim = await claimTurn(db, tokenHash, message, MAX_TURNS);
  if (claim.status === "done") {
    return reply({ reply: DONE_REPLY, done: true, closing: set.closing });
  }
  if (claim.status === "turn_limit") {
    return reply({ error: "turn_limit", reply: LIMIT_REPLY }, 429);
  }
  if (claim.status !== "ok") {
    return reply(
      { error: claim.status },
      claim.status === "expired" ? 410 : 404,
    );
  }

  const providers = await publicChatProviders(db, ONBOARDING_MODEL);
  const history = await loadMessages(db, link.tenantId, link.id);
  const answer = await answerOrWait(db, link.tenantId, "onboarding-chat", () =>
    askOnboarding(
      providers,
      set,
      link.answers,
      link.known,
      history,
      link.tenantId,
    ),
  );
  if (!answer) {
    return reply({
      reply: WAIT_REPLY,
      retry: true,
      progress: progress(set, link.answers),
    });
  }
  const answers = dropBadPhone({ ...link.answers, ...answer.answers });
  if (Object.keys(answer.answers).length > 0) {
    await saveAnswers(db, link.tenantId, link.id, answers);
  }
  const end = turnEnd(set, link.answers, answers, answer);
  await saveReply(db, link.tenantId, link.id, end.reply);

  const bound = await bindOpenLink(db, link, answers);
  await saveCardLinks(db, bound, visitorLinks(history));
  const done =
    end.ends &&
    (bound.clientId ?? bound.leadId) !== null &&
    (await finishOnboarding(db, bound, set, answers));
  return reply({
    reply: end.reply,
    done,
    closing: set.closing,
    progress: progress(set, answers),
  });
}

/** Answered questions out of all, for the progress bar. */
function progress(set: QuestionSet, answers: Record<string, string>) {
  const total = set.questions.length;
  return { answered: total - openQuestionKeys(set, answers).length, total };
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
