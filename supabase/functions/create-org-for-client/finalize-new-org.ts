import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { cloneIntoTenant } from "./clone-entities.ts";
import { runProvisionFollowup } from "./provision-followup.ts";
import { recordProvision } from "./provision.ts";
import { json } from "./respond.ts";
import { shareClientAssets } from "./share-assets.ts";
import { shareIntegrations } from "./share-integrations.ts";
import type { ShareTarget } from "./share-integrations.ts";

export type FinalizeOrgInput = {
  supabaseUrl: string;
  token: string;
  sourceTenantId: string;
  targetTenantId: string;
  client_id: string;
  userId: string;
  copiedClientId: string | null;
  // deno-lint-ignore no-explicit-any
  newTenant: any;
  ownerStatus: string;
  invitedEmail: string | null | undefined;
  selectedIntegrationIds: Array<string>;
  share_llm: boolean;
  selectedPageIds: Array<string>;
  selectedSiteIds: Array<string>;
  selectedTableIds: Array<string>;
  selectedDashboardIds: Array<string>;
  selectedAutomationIds: Array<string>;
  clone_carmen: boolean;
  warnings: Array<string>;
};

export async function finalizeNewOrg(
  admin: SupabaseClient,
  input: FinalizeOrgInput,
): Promise<Response> {
  const target: ShareTarget = {
    sourceTenantId: input.sourceTenantId,
    targetTenantId: input.targetTenantId,
    userId: input.userId,
    warnings: input.warnings,
  };
  const sharedIntegrationCount = await shareIntegrations(
    admin,
    target,
    input.selectedIntegrationIds,
    input.share_llm,
  );
  const {
    sharedPagesCount,
    sharedSitesCount,
    sharedTablesCount,
    sharedDashboardsCount,
  } = await shareClientAssets(admin, target, {
    client_id: input.client_id,
    selectedPageIds: input.selectedPageIds,
    selectedSiteIds: input.selectedSiteIds,
    selectedTableIds: input.selectedTableIds,
    selectedDashboardIds: input.selectedDashboardIds,
  });
  const cloneResults = await cloneIntoTenant(
    admin,
    { supabaseUrl: input.supabaseUrl, token: input.token },
    {
      sourceTenantId: input.sourceTenantId,
      targetTenantId: input.targetTenantId,
    },
    {
      clone_carmen: input.clone_carmen,
      selectedAutomationIds: input.selectedAutomationIds,
      warnings: input.warnings,
    },
  );

  await recordProvision(admin, {
    source_client_id: input.client_id,
    source_tenant_id: input.sourceTenantId,
    child_tenant_id: input.targetTenantId,
    child_client_id: input.copiedClientId,
    created_by: input.userId,
  });
  await runProvisionFollowup(admin, input.client_id, input.warnings);

  return json({
    success: true,
    tenant: input.newTenant,
    owner_status: input.ownerStatus,
    invited_email: input.invitedEmail,
    copied_client_id: input.copiedClientId,
    shared: {
      integrations: sharedIntegrationCount,
      pages: sharedPagesCount,
      sites: sharedSitesCount,
      tables: sharedTablesCount,
      dashboards: sharedDashboardsCount,
      automations: input.selectedAutomationIds.length,
    },
    clone_results: cloneResults,
    warnings: input.warnings,
  });
}
