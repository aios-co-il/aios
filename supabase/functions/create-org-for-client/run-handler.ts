import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { authenticateCaller } from "./caller.ts";
import { cloneIntoTenant } from "./clone-entities.ts";
import { copyClientProfile } from "./copy-client.ts";
import { returnExistingProvision } from "./idempotent-return.ts";
import { createChildTenant } from "./new-tenant.ts";
import { asStringArray } from "./org-helpers.ts";
import { assignOwner } from "./owner.ts";
import { loadOwnerContact } from "./owner-contact.ts";
import { findExistingProvision, recordProvision } from "./provision.ts";
import { json } from "./respond.ts";
import { shareClientAssets } from "./share-assets.ts";
import { shareIntegrations } from "./share-integrations.ts";
import { loadSourceClient } from "./source-client.ts";

/** POST handler body for create-org-for-client. */
export async function runCreateOrgForClient(req: Request): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey);

  const caller = await authenticateCaller(admin, req);
  if (caller instanceof Response) {
    return caller;
  }
  const { user, token, userRoles, isSuperAdmin } = caller;

  const body = await req.json().catch(() => ({}));
  const {
    client_id,
    template_id,
    share_llm = false,
    clone_carmen = true,
    copy_client_details = true,
    share_integration_ids,
    share_social_page_ids,
    share_wordpress_site_ids,
    share_crm_table_ids,
    share_automation_ids,
  } = body;

  const selectedIntegrationIds = asStringArray(share_integration_ids);
  const selectedPageIds = asStringArray(share_social_page_ids);
  const selectedSiteIds = asStringArray(share_wordpress_site_ids);
  const selectedTableIds = asStringArray(share_crm_table_ids);
  const selectedAutomationIds = asStringArray(share_automation_ids);

  if (!client_id) {
    return json({ error: "client_id is required" }, 400);
  }

  const source = await loadSourceClient(
    admin,
    client_id,
    userRoles,
    isSuperAdmin,
  );
  if (source instanceof Response) {
    return source;
  }
  const { client, sourceTenantId, orgType, warnings } = source;

  const existingProvision = await findExistingProvision(admin, client_id);
  if (existingProvision) {
    return await returnExistingProvision(admin, existingProvision, warnings);
  }

  const { contacts, ownerEmail, ownerName } = await loadOwnerContact(
    admin,
    client_id,
    client,
    warnings,
  );
  const { newTenant, targetTenantId, tenantName } = await createChildTenant(
    admin,
    {
      client_id,
      client,
      ownerName,
      ownerEmail,
      sourceTenantId,
      orgType,
      template_id,
      userId: user.id,
      warnings,
    },
  );
  const { ownerStatus, invitedEmail } = await assignOwner(
    admin,
    targetTenantId,
    { email: ownerEmail, name: ownerName, tenantName, invitedBy: user.id },
  );

  let copiedClientId: string | null = null;
  if (copy_client_details) {
    copiedClientId = await copyClientProfile(
      admin,
      targetTenantId,
      tenantName,
      client,
      contacts,
      warnings,
    );
  }

  const target = {
    sourceTenantId,
    targetTenantId,
    userId: user.id,
    warnings,
  };
  const sharedIntegrationCount = await shareIntegrations(
    admin,
    target,
    selectedIntegrationIds,
    share_llm,
  );
  const { sharedPagesCount, sharedSitesCount, sharedTablesCount } =
    await shareClientAssets(admin, target, {
      client_id,
      selectedPageIds,
      selectedSiteIds,
      selectedTableIds,
    });
  const cloneResults = await cloneIntoTenant(
    admin,
    { supabaseUrl, token },
    { sourceTenantId, targetTenantId },
    { clone_carmen, selectedAutomationIds, warnings },
  );

  await recordProvision(admin, {
    source_client_id: client_id,
    source_tenant_id: sourceTenantId,
    child_tenant_id: targetTenantId,
    child_client_id: copiedClientId,
    created_by: user.id,
  });

  const { error: campaignerSyncErr } = await admin.rpc(
    "sync_child_tenant_campaigner_access",
    { _source_client_id: client_id },
  );
  if (campaignerSyncErr) {
    warnings.push("campaigner_child_access: " + campaignerSyncErr.message);
  }

  return json({
    success: true,
    tenant: newTenant,
    owner_status: ownerStatus,
    invited_email: invitedEmail,
    copied_client_id: copiedClientId,
    shared: {
      integrations: sharedIntegrationCount,
      pages: sharedPagesCount,
      sites: sharedSitesCount,
      tables: sharedTablesCount,
      automations: selectedAutomationIds.length,
    },
    clone_results: cloneResults,
    warnings,
  });
}
