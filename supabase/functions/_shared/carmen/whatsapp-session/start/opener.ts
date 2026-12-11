import {
  buildCarmenMergedHistory,
  type SessionTurn,
} from "../../../carmen-session-history.ts";
import {
  excludeCurrentTurnFromContext,
  fetchRecentChatContext,
} from "../chat-context.ts";
import type { CarmenSessionRow } from "../contracts.ts";
import { runCarmenAI } from "../run-ai.ts";
import type { CallerFacts, RoutedTurn } from "../turn/contracts.ts";
import { saveFirstExchange } from "./first-exchange.ts";

/** What the opener needs to name: the call word, the end word and the agent's name. */
export type OpenerWords = {
  triggerKeyword: string;
  endKeyword: string;
  agentName: string;
};

/**
 * Context-aware opener: load recent chat history so Carmen doesn't reintroduce
 * herself on every new session. If there's prior conversation, she picks up
 * naturally; otherwise she sends a normal first-time greeting.
 */
export async function sendOpener(
  turn: RoutedTurn,
  caller: CallerFacts,
  session: CarmenSessionRow,
  agentId: string,
  words: OpenerWords,
): Promise<void> {
  const { ctx, supabase, chatId } = turn;
  const recentContext = await fetchRecentChatContext(
    supabase,
    ctx.tenantId,
    chatId,
    ctx.isGroup,
    ctx.phoneNumber,
  );
  const priorContext = excludeCurrentTurnFromContext(
    recentContext,
    ctx.messageText,
  );
  const mergedHistory = buildCarmenMergedHistory(priorContext, []);
  const hasPriorContext = priorContext.length > 0;

  let opener: string;
  try {
    opener = await runCarmenAI(
      supabase,
      agentId,
      ctx.tenantId,
      openerPrompt(hasPriorContext, words) + caller.identityContext,
      mergedHistory,
      caller.callerPhone,
      ctx.senderName,
      turn.waNotify,
      turn.automationCtx,
      turn.personaSource,
      ctx.followOwnerBrain === true,
    );
  } catch (err) {
    console.error("[CARMEN] contextual opener failed, falling back:", err);
    opener = hasPriorContext
      ? "אני קוראת את ההודעות האחרונות וממשיכה מהבקשה הקודמת."
      : `היי, ${words.agentName} כאן. מה תרצה לבדוק? (לסיום: "${words.endKeyword}")`;
  }

  const history: Array<SessionTurn> = [
    {
      role: "assistant",
      content: opener,
      timestamp: new Date().toISOString(),
    },
  ];
  await saveFirstExchange(turn, session, history, opener);
}

/** The instruction for a bare call word: pick up the open topic, or greet once. */
function openerPrompt(hasPriorContext: boolean, words: OpenerWords): string {
  const { triggerKeyword, endKeyword } = words;
  return hasPriorContext
    ? `המשתמש פנה אלייך שוב במילת הטריגר "${triggerKeyword}" בלי לחזור על הבקשה. קראי את היסטוריית השיחה המצורפת לפי הסדר לפני שאת עונה. זה אינו מפגש ראשון: אסור לענות תשובה כללית כמו "כן, מה צריך?", "במה לעזור?" או "איך אפשר לעזור?". זהי את הבקשה, השאלה או הפעולה האחרונה שעדיין פתוחה והמשיכי ממנה באופן ענייני. אם חסר פרט, שאלי שאלת המשך ספציפית שמוכיחה שהבנת את הנושא. אם הכול כבר נסגר, התייחסי במפורש לנושא האחרון ושאלי שאלה ספציפית לגביו. אל תציגי את עצמך מחדש ואל תזכירי את מילת הסיום אלא אם נשאלת.`
    : `המשתמש פתח שיחה חדשה במילת הטריגר "${triggerKeyword}" בלי שאלה ספציפית. אין היסטוריית שיחה איתו. ברכי אותו במשפט קצר וטבעי ושאלי במה לעזור. ציין את מילת הסיום "${endKeyword}" פעם אחת בלבד.`;
}
