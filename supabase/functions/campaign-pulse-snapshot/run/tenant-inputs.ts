/* eslint-disable @typescript-eslint/no-explicit-any */
import { countStoppedCampaignsByClient } from "../../_shared/campaign-pulse.ts";
import { clientCampaignServices } from "../context.ts";
import { loadTenantAgencies } from "../tenant/agencies.ts";
import { loadLatestClientCalls } from "../tenant/client-calls.ts";
import { loadActiveClients } from "../tenant/clients.ts";
import { loadCriticalIssues } from "../tenant/critical-issues.ts";
import { loadOnboardingClients } from "../tenant/onboarding.ts";
import { loadClientReportTables } from "../tenant/report-tables.ts";

/** One org's agencies, campaign clients, report tables, calls and issues. */
export async function loadTenantInputs(supabase: any, tenantId: string) {
  const agencies = await loadTenantAgencies(supabase, tenantId);
  if ("error" in agencies) {
    return { error: agencies.error };
  }
  const { agencyIds, alertTenantIds } = agencies;
  const active = await loadActiveClients(supabase, agencyIds);
  if ("error" in active) {
    return { error: active.error };
  }
  const onboarding = await loadOnboardingClients(supabase, agencyIds);
  if ("error" in onboarding) {
    return { error: onboarding.error };
  }
  const { onboardingClients } = onboarding;
  const campaignClients = active.clients.filter(
    (client: any) => clientCampaignServices(client).size > 0,
  );
  const clientIds = campaignClients.map((client: any) => client.id);
  const tables = await loadClientReportTables(supabase, campaignClients);
  if ("error" in tables) {
    return { error: tables.error };
  }
  const { latestCallByClient, clientCallDataAvailable } =
    await loadLatestClientCalls(supabase, clientIds);
  const { reportTables } = tables;
  const activeTablesByClient = reportTables.activeByClient;
  const criticalIssues = await loadCriticalIssues(
    supabase,
    alertTenantIds,
    campaignClients,
    activeTablesByClient,
  );
  return {
    onboardingClients,
    campaignClients,
    reportTables,
    activeTablesByClient,
    latestCallByClient,
    clientCallDataAvailable,
    criticalIssues,
    stoppedByClient: countStoppedCampaignsByClient(criticalIssues),
  };
}
