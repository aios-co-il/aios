import { clientReportLinks } from "../../client-reports/links.ts";
import { isCampaignReportQuestion } from "../../client-reports/question.ts";
import { clientReportReply } from "../../client-reports/reply.ts";
import type { RoutedTurn } from "./contracts.ts";

/**
 * The group's own client asked about its campaigns in a group at the
 * client_reports level: Carmen answers with the report links its schedules
 * already send. False when the message is not such a question, or the client
 * has no shared report, so the caller hands it to the team instead.
 */
export async function answerClientReport(
  turn: RoutedTurn,
  intake: { clientIds: Array<string> },
): Promise<boolean> {
  const { ctx, supabase, chatId } = turn;
  if (!isCampaignReportQuestion(ctx.messageText)) {
    return false;
  }
  let links: Array<string>;
  try {
    links = await clientReportLinks(supabase, ctx.tenantId, intake.clientIds);
  } catch (error) {
    console.error("[carmen] client report links unreadable", {
      tenantId: ctx.tenantId,
      error,
    });
    return false;
  }
  if (!links.length) {
    console.log("[carmen] client has no shared report; forwarding instead", {
      tenantId: ctx.tenantId,
      clientIds: intake.clientIds,
    });
    return false;
  }
  await turn.routedSend(chatId, clientReportReply(links));
  return true;
}
