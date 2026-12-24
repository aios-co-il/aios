import type { DbClient } from "../_shared/supabase-clients.ts";
import { loadCall } from "./calls.ts";
import type { ToolResult } from "./leave-message.ts";

/** The phone agent's tool that hands a team member's request to the org's full assistant. */
export const ASK_TOOL = "ask_assistant";

/** The ask_assistant tool's arguments: the call id comes from the call, the question from the caller. */
export type AskArgs = { call_id?: unknown; question?: unknown };

/** Runs a question through the assistant's brain; injected so tests need no model. */
export type AskBrain = (
  tenantId: string,
  question: string,
  phone: string,
  name: string | null,
) => Promise<string>;

const MAX_QUESTION = 1000;
const VOICE_NOTE =
  "\n\n[שיחה קולית: ענה בעברית, עד שלושה משפטים קצרים, בלי רשימות ובלי סימנים.]";

/**
 * Answers a team member's request in a call. Only a call the server classified as the org's own
 * team may use it, and the brain runs as that member (their phone, their org), so its tools
 * apply that member's role. The tenant, the phone and the kind come from the call row, never
 * from the tool's arguments.
 */
export async function askAssistant(
  db: DbClient,
  brain: AskBrain,
  args: AskArgs,
): Promise<ToolResult> {
  const question =
    typeof args.question === "string"
      ? args.question.trim().slice(0, MAX_QUESTION)
      : "";
  if (!question) {
    return { ok: false, result: "לא נאמרה בקשה." };
  }
  const call = await loadCall(
    db,
    typeof args.call_id === "string" ? args.call_id.trim() : "",
  );
  if (!call || call.callerKind !== "staff" || !call.callerPhone) {
    return { ok: false, result: "בשיחה הזו אין גישה לנתונים ולפעולות." };
  }
  try {
    const answer = await brain(
      call.tenantId,
      question + VOICE_NOTE,
      call.callerPhone,
      call.callerName,
    );
    return { ok: true, result: answer };
  } catch (e) {
    console.error("[carmen-phone] ask_assistant failed", {
      tenantId: call.tenantId,
      error: e instanceof Error ? e.message : String(e),
    });
    return { ok: false, result: "לא הצלחתי לבדוק את זה עכשיו." };
  }
}
