/** Adds a row's notes to its lead as a lead update by the importing user. */
import type { ImportCaller } from "./caller.ts";

/** Whether the note was saved; a failed insert is logged, not thrown. */
export async function addNotesUpdate(
  caller: ImportCaller,
  leadId: string,
  notes: string,
): Promise<boolean> {
  const { error: updateError } = await caller.admin
    .from("lead_updates")
    .insert({
      lead_id: leadId,
      user_id: caller.userId,
      content: notes.trim(),
    });
  if (updateError) {
    console.error(`Error adding update for lead ${leadId}:`, updateError);
    return false;
  }
  return true;
}
