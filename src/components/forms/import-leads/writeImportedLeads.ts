import { supabase } from "@/integrations/supabase/client";
import type { ImportRow } from "./types";
import type { LeadUpdate } from "./planLeadWrites";

/** The ids the rows' leads have: existing ids for updates, new ids for inserts. */
export type WrittenLeads = {
  uniqueLeadUpdates: Array<LeadUpdate>;
  uniqueLeadInserts: Array<ImportRow>;
  insertedIds: Array<string>;
};

/** Links each written lead to its tags; a failure is logged, not thrown. */
export async function writeLeadTags(
  written: WrittenLeads,
  tagIdMap: Record<string, string>,
  tenantId: string,
  userId: string,
) {
  const { uniqueLeadUpdates, uniqueLeadInserts, insertedIds } = written;
  // Create chat_contact_tags for tags
  const tagRecords: Array<{
    tag_id: string;
    lead_id: string;
    tenant_id: string;
    user_id: string;
  }> = [];

  // For updates (use deduplicated list)
  for (const { tags, existingId } of uniqueLeadUpdates) {
    for (const tagName of tags) {
      const tagId = tagIdMap[tagName.toLowerCase()];
      if (tagId) {
        tagRecords.push({
          tag_id: tagId,
          lead_id: existingId,
          tenant_id: tenantId,
          user_id: userId,
        });
      }
    }
  }

  // For inserts (use deduplicated list)
  uniqueLeadInserts.forEach(({ tags }, idx) => {
    const leadId = insertedIds[idx];
    if (leadId) {
      for (const tagName of tags) {
        const tagId = tagIdMap[tagName.toLowerCase()];
        if (tagId) {
          tagRecords.push({
            tag_id: tagId,
            lead_id: leadId,
            tenant_id: tenantId,
            user_id: userId,
          });
        }
      }
    }
  });

  // Deduplicate tag records before inserting (use lead_id|tag_id as key)
  const uniqueTagRecords = Array.from(
    new Map(tagRecords.map((r) => [`${r.lead_id}|${r.tag_id}`, r])).values(),
  );

  // Insert tag records
  if (uniqueTagRecords.length > 0) {
    const { error: tagError } = await supabase
      .from("chat_contact_tags")
      .upsert(uniqueTagRecords, {
        onConflict: "tag_id,lead_id",
        ignoreDuplicates: true,
      })
      .select();

    if (tagError) {
      console.error(
        "[Import Debug] Error inserting tags:",
        tagError.message,
        tagError.details,
        tagError.hint,
      );
    }
  }
}

/** Adds each written lead's update texts; returns how many were added. */
export async function writeLeadUpdates(
  written: WrittenLeads,
  userId: string,
): Promise<number> {
  const { uniqueLeadUpdates, uniqueLeadInserts, insertedIds } = written;
  // Create lead_updates records from update columns
  const leadUpdateRecords: Array<{
    lead_id: string;
    user_id: string;
    content: string;
  }> = [];

  // For updated leads (use deduplicated list)
  for (const { updates: rowUpdates, existingId } of uniqueLeadUpdates) {
    for (const content of rowUpdates) {
      leadUpdateRecords.push({
        lead_id: existingId,
        user_id: userId,
        content,
      });
    }
  }

  // For inserted leads (use deduplicated list)
  uniqueLeadInserts.forEach(({ updates: rowUpdates }, idx) => {
    const leadId = insertedIds[idx];
    if (leadId) {
      for (const content of rowUpdates) {
        leadUpdateRecords.push({
          lead_id: leadId,
          user_id: userId,
          content,
        });
      }
    }
  });

  // Insert lead_updates records
  if (leadUpdateRecords.length > 0) {
    const { error: updateError } = await supabase
      .from("lead_updates")
      .insert(leadUpdateRecords);
    if (updateError) {
      console.error("Error inserting lead updates:", updateError);
    }
  }
  return leadUpdateRecords.length;
}
