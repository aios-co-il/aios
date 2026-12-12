import { supabase } from "@/integrations/supabase/client";
import { fillExistingLeads } from "./fillExistingLeads";
import type { LeadUpdate } from "./planLeadWrites";
import type { ImportRow } from "./types";

/** Fills the matched leads' empty fields, inserts the new ones and returns their new ids in order. */
export async function writeLeads(
  uniqueLeadUpdates: Array<LeadUpdate>,
  uniqueLeadInserts: Array<ImportRow>,
  tenantId: string,
): Promise<Array<string>> {
  // Matched leads only get the fields they are missing (deduplicated)
  await fillExistingLeads(uniqueLeadUpdates, tenantId);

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
