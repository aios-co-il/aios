import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { pickClientFieldsForChildTenant } from "./copy-client-fields.ts";

/**
 * Copies the client profile into the new tenant: a default agency, the
 * client row and its contacts. Failures become warnings.
 */
export async function copyClientProfile(
  admin: SupabaseClient,
  targetTenantId: string,
  tenantName: string,
  // deno-lint-ignore no-explicit-any
  client: any,
  // deno-lint-ignore no-explicit-any
  contacts: Array<any> | null,
  warnings: Array<string>,
): Promise<string | null> {
  let copiedClientId: string | null = null;
  const { data: agency, error: agencyErr } = await admin
    .from("agencies")
    .insert({
      tenant_id: targetTenantId,
      name: tenantName,
      is_default: true,
      status: "active",
    })
    .select("id")
    .single();

  if (agencyErr || !agency) {
    warnings.push(
      "copy_client_details (agency): " + (agencyErr?.message || "failed"),
    );
  } else {
    const clientFields = pickClientFieldsForChildTenant(
      client as Record<string, unknown>,
    );

    const { data: newClient, error: newClientErr } = await admin
      .from("clients")
      .insert({
        ...clientFields,
        tenant_id: targetTenantId,
        agency_id: agency.id,
        name: client.name,
      })
      .select("id")
      .single();

    if (newClientErr || !newClient) {
      warnings.push(
        "copy_client_details (client): " + (newClientErr?.message || "failed"),
      );
    } else {
      copiedClientId = newClient.id;
      const contactRows = (contacts || []).map((c: any) => ({
        client_id: newClient.id,
        tenant_id: targetTenantId,
        contact_name: c.contact_name,
        email: c.email,
        phone: c.phone,
        is_primary: !!c.is_primary,
      }));
      if (contactRows.length) {
        const { error: contactsErr } = await admin
          .from("client_contacts")
          .insert(contactRows);
        if (contactsErr) {
          warnings.push(
            "copy_client_details (contacts): " + contactsErr.message,
          );
        }
      }
    }
  }

  return copiedClientId;
}
