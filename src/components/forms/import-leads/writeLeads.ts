import { supabase } from "@/integrations/supabase/client";
import type { LeadUpdate } from "./planLeadWrites";
import type { ImportRow } from "./types";

/** Upserts the updated leads, inserts the new ones and returns their new ids in order. */
export async function writeLeads(
  uniqueLeadUpdates: Array<LeadUpdate>,
  uniqueLeadInserts: Array<ImportRow>,
): Promise<Array<string>> {
  // Execute updates (deduplicated)
  if (uniqueLeadUpdates.length > 0) {
    const { error } = await supabase
      .from("leads")
      .upsert(uniqueLeadUpdates.map((u) => u.lead));
    if (error) {
      throw error;
    }
  }

  // Execute inserts and get new IDs (deduplicated)
  const insertedIds: Array<string> = [];
  if (uniqueLeadInserts.length > 0) {
    const { data: insertedData, error } = await supabase
      .from("leads")
      .insert(uniqueLeadInserts.map((i) => i.lead))
      .select("id");
    if (error) {
      throw error;
    }
    if (insertedData) {
      insertedIds.push(...insertedData.map((d) => d.id));
    }
  }
  return insertedIds;
}
