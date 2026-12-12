import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { generateSlug } from "./org-helpers.ts";

export type NewTenantInput = {
  client_id: string;
  // deno-lint-ignore no-explicit-any
  client: any;
  ownerName: string | null | undefined;
  ownerEmail: string | null | undefined;
  sourceTenantId: string;
  orgType: "root" | "organization" | "sub_organization";
  template_id: string | undefined;
  userId: string;
  warnings: Array<string>;
};

/**
 * Creates the tenant under the source tenant with a free slug, seeds it from
 * a template (or the defaults) and makes the caller its owner.
 */
export async function createChildTenant(
  admin: SupabaseClient,
  input: NewTenantInput,
) {
  const { client_id, client, ownerName, ownerEmail, sourceTenantId } = input;
  const { orgType, template_id, warnings, userId } = input;
  const tenantName =
    client.name || ownerName || `ארגון ${client_id.slice(0, 6)}`;
  const baseSlug = generateSlug(tenantName);
  let slug = baseSlug;
  let slugCounter = 1;
  while (true) {
    const { data: existing } = await admin
      .from("tenants")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (!existing) {
      break;
    }
    slug = `${baseSlug}-${slugCounter++}`;
  }

  const { data: newTenant, error: tenantErr } = await admin
    .from("tenants")
    .insert({
      name: tenantName,
      slug,
      contact_name: ownerName || null,
      contact_email: ownerEmail || null,
      parent_tenant_id: sourceTenantId,
      status: "active",
      allow_super_admin_access: true,
      org_type: orgType,
    })
    .select()
    .single();

  if (tenantErr || !newTenant) {
    throw new Error("Failed to create tenant: " + tenantErr?.message);
  }

  const targetTenantId: string = newTenant.id;

  if (template_id) {
    await admin
      .rpc("copy_tenant_template", {
        _source_tenant_id: template_id,
        _target_tenant_id: targetTenantId,
      })
      .then(
        ({ error: e }) =>
          e && warnings.push("copy_tenant_template: " + e.message),
      );
  } else {
    await admin
      .rpc("initialize_tenant_menu_items", { _tenant_id: targetTenantId })
      .then(({ error: e }) => e && warnings.push("menu_items: " + e.message));
    await admin
      .rpc("initialize_default_custom_fields", { _tenant_id: targetTenantId })
      .then(
        ({ error: e }) => e && warnings.push("custom_fields: " + e.message),
      );
    await admin
      .rpc("initialize_tenant_terminology", {
        _tenant_id: targetTenantId,
        _business_type: "marketing_agency",
      })
      .then(({ error: e }) => e && warnings.push("terminology: " + e.message));
  }

  await admin
    .from("tenant_users")
    .insert({ tenant_id: targetTenantId, user_id: userId, role: "owner" });
  await admin
    .from("user_roles")
    .insert({ user_id: userId, role: "owner", tenant_id: targetTenantId });

  return { newTenant, targetTenantId, tenantName };
}
