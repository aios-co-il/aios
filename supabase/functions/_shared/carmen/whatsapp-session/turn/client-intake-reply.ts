import { sendStaffAlert } from "../../../staff-alert/send.ts";
import {
  CLIENT_INTAKE_REPLY_HE,
  forwardClientRequest,
} from "../../client-intake.ts";
import type { RoutedTurn } from "./contracts.ts";

/**
 * The group's own client addressed Carmen in a group that answers clients:
 * a fixed thank-you, never an AI answer, and the request goes to the team.
 */
export async function answerClientIntake(
  turn: RoutedTurn,
  intake: { groupId: string; clientIds: Array<string> },
): Promise<void> {
  const { ctx, supabase, chatId } = turn;
  const { tenantId, senderName, phoneNumber, messageText } = ctx;
  await turn.routedSend(chatId, CLIENT_INTAKE_REPLY_HE);
  await forwardClientRequest({
    db: supabase,
    tenantId,
    groupId: intake.groupId,
    clientIds: intake.clientIds,
    senderName,
    senderPhone: phoneNumber,
    message: messageText,
    sendAlert: async (phone, message) => {
      const result = await sendStaffAlert({
        supabase,
        supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
        serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        tenantId,
        phone,
        message,
      });
      if (!result.sent) {
        console.error("[carmen] client request not forwarded", {
          tenantId,
          status: result.status,
          error: result.error,
        });
      }
      return result.sent;
    },
  });
}
