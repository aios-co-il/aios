/**
 * The spoken half of whatsapp_reply: a question asked in a voice note is answered in writing and
 * then as a voice note, as Carmen does. It goes to the request's own chat on its own line, both
 * named by the database, and the written answer has already gone, so a failure here is logged only.
 */
import { type Ctx, restHeaders, SUPABASE_URL } from "./store.ts";

/** Where the answer goes: the request's own line and chat. */
export type ReplyTarget = { integration_id: string; chat_phone: string };

/** Speaks the answer when the request was a voice note; true when the note was sent. */
export async function speakAnswer(
  ctx: Ctx,
  requestId: string,
  target: ReplyTarget,
  text: string,
): Promise<boolean> {
  try {
    if (!(await wasVoiceNote(ctx, requestId))) {
      return false;
    }
    const res = await fetch(
      `${SUPABASE_URL}/functions/v1/send-manus-wa-voice`,
      {
        method: "POST",
        headers: restHeaders,
        body: JSON.stringify({
          tenant_id: ctx.tenantId,
          integration_id: target.integration_id,
          to: `${target.chat_phone}@c.us`,
          text,
        }),
      },
    );
    if (!res.ok) {
      console.error(
        `[claude-byo-mcp] voice answer to request ${requestId} not sent: ${res.status}`,
      );
    }
    return res.ok;
  } catch (error) {
    console.error(
      `[claude-byo-mcp] voice answer to request ${requestId} failed`,
      error,
    );
    return false;
  }
}

/** Whether the caller's org got this request as a voice note. */
async function wasVoiceNote(ctx: Ctx, requestId: string): Promise<boolean> {
  const query = new URLSearchParams({
    select: "voice_note",
    tenant_id: `eq.${ctx.tenantId}`,
    id: `eq.${requestId}`,
  });
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/tenant_claude_requests?${query}`,
    { headers: restHeaders },
  );
  if (!res.ok) {
    throw new Error(`voice note lookup ${res.status}`);
  }
  const rows = (await res.json()) as Array<{ voice_note: boolean }>;
  return rows[0]?.voice_note === true;
}
