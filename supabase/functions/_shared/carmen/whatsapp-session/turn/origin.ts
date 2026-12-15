import { requireOriginChatId } from "../../../carmen-session-identity.ts";
import type { CarmenContext } from "../contracts.ts";
import type { TurnStop } from "./contracts.ts";

/** The turn's chat JID, refusing a turn without one or with a mismatched group flag. */
export function checkTurnOrigin(
  ctx: CarmenContext,
): TurnStop | { chatId: string } {
  const origin = requireOriginChatId(ctx.chatId);
  if (!origin.ok) {
    console.error(
      "[carmen] refusing turn without chat_id — never route by speaker phone",
      {
        tenantId: ctx.tenantId,
        chatId: ctx.chatId,
        isGroup: ctx.isGroup,
      },
    );
    return { stop: { handled: false, reason: "missing_chat_id" } };
  }
  if (origin.isGroup !== ctx.isGroup) {
    console.error(
      "[carmen] refusing turn: isGroup flag does not match chat JID",
      {
        tenantId: ctx.tenantId,
        chatId: origin.chatId,
        isGroup: ctx.isGroup,
      },
    );
    return { stop: { handled: true, outcome: "error" } };
  }
  return { chatId: origin.chatId };
}
