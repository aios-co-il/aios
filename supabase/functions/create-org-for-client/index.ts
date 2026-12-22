// create-org-for-client — from an existing client record, spin up a fully-wired tenant:
//   • tenant created (name = client name, org_type derived from source hierarchy)
//   • primary contact becomes owner (invited if not yet a user)
//   • selected integrations shared via integration_tenant_access
//   • selected social_pages / wordpress_sites / crm_tables shared via junction tables
//   • optional client profile copied into the new tenant
//   • selected automations (+ optional Carmen) cloned via clone-entity-to-tenant
//
// Input: {
//   client_id,
//   template_id?,
//   share_llm?: boolean,
//   clone_carmen?: boolean,
//   copy_client_details?: boolean,
//   share_integration_ids?: string[],
//   share_social_page_ids?: string[],
//   share_wordpress_site_ids?: string[],
//   share_crm_table_ids?: string[],
//   share_automation_ids?: string[],
// }
// Output: { tenant, owner_status, invited_email?, shared: {...}, warnings[] }

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { appLinkOrigin } from "../_shared/google-oauth/app-origin.ts";
import { authenticateCaller } from "./caller.ts";
import { cloneIntoTenant } from "./clone-entities.ts";
import { copyClientProfile } from "./copy-client.ts";
import { createChildTenant } from "./new-tenant.ts";
import { asStringArray } from "./org-helpers.ts";
import { assignOwner } from "./owner.ts";
import { loadOwnerContact } from "./owner-contact.ts";
import { corsHeaders, json } from "./respond.ts";
import { shareClientAssets } from "./share-assets.ts";
import { shareIntegrations } from "./share-integrations.ts";
import { loadSourceClient } from "./source-client.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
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
    const appOrigin = appLinkOrigin(req.headers.get("origin"));
    const { ownerStatus, invitedEmail, invitationUrl } = await assignOwner(
      admin,
      targetTenantId,
      {
        email: ownerEmail,
        name: ownerName,
        tenantName,
        invitedBy: user.id,
        appOrigin,
        warnings,
      },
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

    return json({
      success: true,
      tenant: newTenant,
      owner_status: ownerStatus,
      invited_email: invitedEmail,
      invitation_url: invitationUrl,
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
  } catch (err: any) {
    console.error("create-org-for-client error:", err);
    return json({ error: err?.message || "Internal server error" }, 500);
  }
});
