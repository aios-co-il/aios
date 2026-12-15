import { supabase } from "@/integrations/supabase/client";
import type { ChatTagRow, LeadStatusRow, NewValueItem } from "./types";

/**
 * Creates the import's new statuses in the tenant, after its highest
 * sort_order, and returns label/key (lowercased) → status_key for new and
 * existing statuses. A status that fails to insert is logged and skipped.
 */
export async function createNewStatuses(
  tenantId: string,
  newValues: Array<NewValueItem>,
  existingStatuses: Array<LeadStatusRow>,
): Promise<Record<string, string>> {
  // Create new statuses
  const newStatuses = newValues.filter((v) => v.type === "status");
  const statusKeyMap: Record<string, string> = {};

  if (newStatuses.length > 0) {
    // Get max sort_order for statuses
    const { data: maxSortData } = await supabase
      .from("lead_statuses")
      .select("sort_order")
      .eq("tenant_id", tenantId)
      .order("sort_order", { ascending: false })
      .limit(1);

    let nextSortOrder =
      (typeof maxSortData?.[0]?.sort_order === "number"
        ? maxSortData[0].sort_order
        : 0) + 1;

    for (const status of newStatuses) {
      const statusKey = status.value
        .toLowerCase()
        .replace(/[^a-z0-9א-ת]/g, "_");
      const { data, error } = await supabase
        .from("lead_statuses")
        .insert({
          tenant_id: tenantId,
          status_key: statusKey,
          label: status.value,
          color: status.color,
          sort_order: nextSortOrder++,
          is_active: true,
        })
        .select("status_key")
        .single();

      if (error) {
        console.error("Error creating status:", error);
      } else if (data) {
        statusKeyMap[status.value.toLowerCase()] = data.status_key;
      }
    }
  }

  // Add existing statuses to the map
  existingStatuses.forEach((s) => {
    statusKeyMap[s.label.toLowerCase()] = s.status_key;
    statusKeyMap[s.status_key.toLowerCase()] = s.status_key;
  });
  return statusKeyMap;
}

/**
 * Creates the import's new chat tags in the tenant and returns name
 * (lowercased) → tag id for new and existing tags; an existing tag wins.
 */
export async function createNewTags(
  tenantId: string,
  newValues: Array<NewValueItem>,
  existingTags: Array<ChatTagRow>,
): Promise<Record<string, string>> {
  // Create new tags
  const newTagsList = newValues.filter((v) => v.type === "tag");
  const tagIdMap: Record<string, string> = {};

  if (newTagsList.length > 0) {
    // Get max sort_order for tags
    const { data: maxTagSortData } = await supabase
      .from("chat_tags")
      .select("sort_order")
      .eq("tenant_id", tenantId)
      .order("sort_order", { ascending: false })
      .limit(1);

    let nextTagSortOrder =
      (typeof maxTagSortData?.[0]?.sort_order === "number"
        ? maxTagSortData[0].sort_order
        : 0) + 1;

    for (const tag of newTagsList) {
      const { data, error } = await supabase
        .from("chat_tags")
        .insert({
          tenant_id: tenantId,
          name: tag.value,
          color: tag.color,
          sort_order: nextTagSortOrder++,
        })
        .select("id, name")
        .single();

      if (error) {
        console.error("Error creating tag:", error);
      } else if (data) {
        tagIdMap[tag.value.toLowerCase()] = data.id;
      }
    }
  }

  // Add existing tags to the map FIRST (before new tags, so new tags don't accidentally overwrite)
  existingTags.forEach((t) => {
    tagIdMap[t.name.toLowerCase()] = t.id;
  });
  return tagIdMap;
}
