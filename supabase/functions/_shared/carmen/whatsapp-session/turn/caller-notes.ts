import {
  loadGroupAgencyVoice,
  loadRelationshipNote,
} from "../../../carmen-group-verification.ts";
import { buildObservedGroupMembersNote } from "../../../carmen-observe-group-member.ts";
import {
  clientGroupAudienceNote,
  findGroupClientName,
} from "../../client-group-audience.ts";
import type { RoutedTurn } from "./contracts.ts";

/** The notes that tell the brain who else hears and who is speaking in an admitted group. */
export async function groupCallerNotes(turn: RoutedTurn): Promise<string> {
  const { ctx, supabase, chatId } = turn;
  const { tenantId, phoneNumber, sourceChannel } = ctx;
  let identityContext = "";
  // Everything said in a client's group reaches the client (AIO-349).
  const audienceClient = await findGroupClientName(supabase, {
    tenantId,
    chatId,
  });
  if (audienceClient) {
    identityContext += clientGroupAudienceNote(audienceClient);
  }
  // Roster from Manus-group traffic only (own_instance). Helps Carmen address
  // known campaigners/contacts by participant_phone when they invoke her.
  if (sourceChannel === "own_instance") {
    try {
      identityContext += await buildObservedGroupMembersNote(
        supabase,
        tenantId,
        chatId,
      );
    } catch (rosterErr) {
      console.warn(
        "[carmen] observed members note failed (non-fatal)",
        rosterErr,
      );
    }
  }
  try {
    identityContext += await loadRelationshipNote(
      supabase,
      tenantId,
      phoneNumber,
    );
  } catch (noteErr) {
    console.warn("[carmen] relationship note failed (non-fatal)", noteErr);
  }
  try {
    identityContext += await loadGroupAgencyVoice(supabase, tenantId, chatId);
  } catch (voiceErr) {
    console.warn("[carmen] agency voice failed (non-fatal)", voiceErr);
  }
  return identityContext;
}
