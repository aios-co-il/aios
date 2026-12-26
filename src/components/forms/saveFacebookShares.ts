import { supabase } from "@/integrations/supabase/client";

/** Shares the connection with the added tenants and removes it from the dropped ones. Throws on the first refused write. */
export async function saveFacebookShares({
  integrationId,
  userId,
  currentShares,
  selectedTenants,
}: FacebookSharesChange): Promise<void> {
  const toAdd = selectedTenants.filter((t) => !currentShares.includes(t));
  const toRemove = currentShares.filter((t) => !selectedTenants.includes(t));

  for (const tenantId of toAdd) {
    const { error } = await supabase.from("tenant_integrations").insert({
      tenant_id: tenantId,
      user_id: userId,
      integration_type: "facebook_lead_ads",
      is_active: true,
      shared_from_integration_id: integrationId,
      settings: { shared: true },
    });
    if (error) {
      throw error;
    }
  }

  for (const tenantId of toRemove) {
    const { error } = await supabase
      .from("tenant_integrations")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("shared_from_integration_id", integrationId);
    if (error) {
      throw error;
    }
  }
}

export type FacebookSharesChange = {
  integrationId: string;
  userId: string;
  /** The tenants the connection is shared with now. */
  currentShares: Array<string>;
  /** The tenants it should be shared with. */
  selectedTenants: Array<string>;
};
