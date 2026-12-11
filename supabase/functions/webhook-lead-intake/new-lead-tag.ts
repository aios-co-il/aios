import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Finds or creates the webhook's tag in the tenant and applies it. */
export async function tagNewLead(
  supabase: SupabaseClient,
  tenantId: string,
  leadId: string,
  tagNameRaw: string,
): Promise<void> {
  try {
    const tagName = tagNameRaw.trim();

    // Check if tag exists
    const { data: existingTag, error: tagQueryError } = await supabase
      .from("chat_tags")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("name", tagName)
      .maybeSingle();

    if (tagQueryError) {
      console.error("⚠️ Error querying existing tag:", tagQueryError);
    } else {
      let tagId = existingTag?.id;

      // Create tag if it doesn't exist
      if (!tagId) {
        const { data: newTag, error: createTagError } = await supabase
          .from("chat_tags")
          .insert({
            tenant_id: tenantId,
            name: tagName,
            color: "#3b82f6", // default blue color
          })
          .select("id")
          .single();

        if (createTagError) {
          console.error("⚠️ Error creating tag:", createTagError);
        } else {
          tagId = newTag.id;
        }
      }

      // Apply tag to lead
      if (tagId) {
        const { error: applyTagError } = await supabase
          .from("chat_contact_tags")
          .insert({
            tenant_id: tenantId,
            tag_id: tagId,
            lead_id: leadId,
            user_id: "00000000-0000-0000-0000-000000000000", // system user placeholder
          });

        if (applyTagError) {
          console.error("⚠️ Error applying tag to lead:", applyTagError);
        }
      }
    }
  } catch (tagError) {
    console.error("⚠️ Error processing tag:", tagError);
  }
}
