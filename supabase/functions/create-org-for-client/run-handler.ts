import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { authenticateCaller } from "./caller.ts";
import { copyClientProfile } from "./copy-client.ts";
import { finalizeNewOrg } from "./finalize-new-org.ts";
import { returnExistingProvision } from "./idempotent-return.ts";
import { createChildTenant } from "./new-tenant.ts";
import { asStringArray } from "./org-helpers.ts";
import { assignOwner } from "./owner.ts";
import { loadOwnerContact } from "./owner-contact.ts";
import { findExistingProvision } from "./provision.ts";
import { json } from "./respond.ts";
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
    share_crm_dashboard_ids,
    share_automation_ids,
  } = body;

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

  return await finalizeNewOrg(admin, {
    supabaseUrl,
    token,
    sourceTenantId,
    targetTenantId,
    client_id,
    userId: user.id,
    copiedClientId,
    newTenant,
    ownerStatus,
    invitedEmail,
    selectedIntegrationIds: asStringArray(share_integration_ids),
    share_llm,
    selectedPageIds: asStringArray(share_social_page_ids),
    selectedSiteIds: asStringArray(share_wordpress_site_ids),
    selectedTableIds: asStringArray(share_crm_table_ids),
    selectedDashboardIds: asStringArray(share_crm_dashboard_ids),
    selectedAutomationIds: asStringArray(share_automation_ids),
    clone_carmen,
    warnings,
  });
}
