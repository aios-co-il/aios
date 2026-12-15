import { buildGroupSenderContextNote } from "../../../carmen-group-sender.ts";
import { findGroupClientAuthor } from "../../client-intake.ts";
import { levelHearsClient } from "../../group-reply-level.ts";
import { resolveCarmenGroupIdentity } from "../../group-identity.ts";
import { answerClientReport } from "./client-report-reply.ts";
import { answerClientIntake } from "./client-intake-reply.ts";
import { groupCallerNotes } from "./caller-notes.ts";
import type { CallerFacts, RoutedTurn, TurnStop } from "./contracts.ts";

/** A group turn that ends here, answered or not, with Carmen's session left as it is. */
const HANDLED: TurnStop = { stop: { handled: true, outcome: "active" } };

/**
 * Authorization is independent from group scope. Being in a group where
 * Carmen is enabled does not grant the author permission to use her.
 */
export async function identifyCaller(
  turn: RoutedTurn,
): Promise<TurnStop | CallerFacts> {
  const { ctx, supabase, chatId, mergedScope, groupLevel, groupRowId } = turn;
  const { tenantId, phoneNumber, senderName, sourceChannel } = ctx;
  // The phone run-ai-agent identifies the caller by: in a group, the author's
  // real phone (a LID resolved), so the tools scope to the same person.
  if (!ctx.isGroup) {
    return { identityContext: "", callerPhone: phoneNumber };
  }

  const senderNote = buildGroupSenderContextNote(phoneNumber, senderName);
  const access = await resolveCarmenGroupIdentity(supabase, {
    tenantId,
    chatId,
    phoneNumber,
    senderName,
    allowedPhones: mergedScope.allowedPhones,
    policyPhoneEntries: mergedScope.policyPhones,
  });
  const clientAuthor =
    levelHearsClient(groupLevel) && groupRowId
      ? await findGroupClientAuthor(supabase, {
          tenantId,
          groupId: groupRowId,
          phone: phoneNumber,
        })
      : null;
  if (clientAuthor && groupRowId) {
    const answered =
      groupLevel === "client_reports" &&
      (await answerClientReport(turn, clientAuthor));
    if (answered) {
      return HANDLED;
    }
    await answerClientIntake(turn, {
      groupId: groupRowId,
      clientIds: clientAuthor.clientIds,
    });
    return HANDLED;
  }
  if (access.allowed && access.role === "client_contact") {
    // Only a group that hears its client answers it, and then only through
    // the report links or the intake above.
    console.log("[carmen] group does not answer clients; staying silent", {
      tenantId,
      chatId,
      groupLevel,
    });
    return HANDLED;
  }
  if (!access.allowed) {
    if (access.reply) {
      await turn.routedSend(chatId, access.reply);
    }
    console.log("[carmen] group author blocked by identity access", {
      tenantId,
      chatId,
      phoneNumber,
      sourceChannel,
      reason: access.reason,
    });
    return HANDLED;
  }
  return {
    identityContext:
      senderNote + access.context + (await groupCallerNotes(turn)),
    callerPhone: access.phone,
  };
}
