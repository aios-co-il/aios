/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  CAMPAIGN_TABLE_TYPES,
  buildPulseDashboardAbsoluteUrl,
  buildPulseWhatsAppDigest,
  classifyCampaignPulseStatus,
  clientAdAccountIds,
  clientCampaignServices as servicesFromClient,
  countStoppedCampaignsByClient,
  computeGoalMetricsFromRecords,
  detectCampaignGoalMode,
  goalRecentRecordCount,
  goalTables,
  isPulseDeliveryExcludedPhone,
  reportTableGoal,
  selectPulseCriticalAlerts,
  tableMatchesServices,
  worstPulseStatus,
} from "../_shared/campaign-pulse.ts";
import { clientGoalModeOf } from "../_shared/campaign-goal/client-goal-mode.ts";
import { resolveNoRecentClientCall } from "../_shared/pulse/client-call.ts";
import {
  cachedLastMetaActivity,
  fetchLastMetaCampaignActivity,
} from "../_shared/fbInsights.ts";
import {
  loadCarmenReportRecipients,
  warnListUnreachable,
} from "../_shared/carmen-report-recipients/load.ts";
import {
  deliverMissingPhoneAlert,
  deliverReportDigest,
} from "./report-digest.ts";
import { rememberPulseDigest } from "./remember-pulse.ts";
import { deliverScopedPulseRecipients } from "./scoped-delivery.ts";
import {
  mergePulseDeliveryPlans,
  planCampaignerPulseDeliveries,
  planTeamManagerPulseDeliveries,
  findCampaignersMissingPulsePhone,
  filterPulsePlansByCampaignerName,
  filterMissingPhoneCampaignersByName,
  type PulseDeliveryPlan,
} from "../_shared/pulse-delivery.ts";
import { PULSE_MANUAL_TRIGGER_SOURCE } from "../_shared/pulse/manual-trigger-source.ts";
import { gatedInstantAlerts, noInstantAlerts } from "./instant-alerts-gate.ts";
import { loadOpenIntegrationDisconnects } from "../_shared/pulse/connection-disconnects.ts";
import { buildPulseCampaignRows } from "../_shared/pulse-campaign-goals.mjs";
import { reportCampaignGoalOf } from "../_shared/campaign-goal/campaign-goals.ts";
import { loadPulseSettings } from "../_shared/pulse-settings.mjs";
import { fetchCampaignLevelRecords } from "../_shared/ads-sync/campaign-records.ts";
import { pulseClientWindows, recordsThrough } from "./client-windows.ts";
import {
  clientNoResultsWindow,
  noResultsDaysByClientOf,
} from "./client-no-results.ts";
import type { OffReportSpend } from "../_shared/pulse/report-off-spending.ts";
import { loadOffReportSpend, splitReportTables } from "./report-tables.ts";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const round = (value: number | null, digits = 2) =>
  value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits;
const jerusalemYmd = (value = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);

function clientCampaignServices(client: any): Set<string> {
  return servicesFromClient(client?.services);
}

async function getMetaToken(
  supabase: any,
  tenantId: string,
): Promise<string | null> {
  let { data } = await supabase
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id")
    .eq("tenant_id", tenantId)
    .in("integration_type", ["facebook", "facebook_lead_ads"])
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (data && !data.api_key && data.shared_from_integration_id) {
    const source = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", data.shared_from_integration_id)
      .eq("is_active", true)
      .maybeSingle();
    if (source.data?.api_key) {
      data = { ...data, api_key: source.data.api_key };
    }
  }
  return data?.api_key || null;
}

function bearerAuthorized(authHeader: string | null): boolean {
  if (!authHeader) {
    return false;
  }
  const cronSecret = Deno.env.get("CAMPAIGN_PULSE_CRON_SECRET");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  if (SERVICE_KEY && authHeader === `Bearer ${SERVICE_KEY}`) {
    return true;
  }
  // Accept any service_role JWT for this project (keys can differ between
  // callers / rotated secrets while still being valid for the same ref).
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) {
      return false;
    }
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    const projectRef =
      Deno.env.get("SUPABASE_PROJECT_ID") || "nzuaubfalileuihehlso";
    return (
      payload?.role === "service_role" &&
      (!payload?.ref || payload.ref === projectRef)
    );
  } catch {
    return false;
  }
}

async function queuePulseWhatsApp(
  supabase: any,
  tenantId: string,
  tenantSlug: string,
  message: string,
  chatId: string | null,
): Promise<boolean> {
  if (isPulseDeliveryExcludedPhone(chatId, tenantSlug)) {
    return false;
  }
  const delivery = await supabase.rpc("claude_notify_david", {
    p_message: message,
    p_tenant: tenantId,
    p_chat_id: chatId,
  });
  return !delivery.error && delivery.data?.queued === true;
}

async function runDailyClientRetention(_supabase: any, _tenantId?: string) {
  // Paused until David defines the situations. Do not queue WhatsApp.
  return {
    mode: "retention_daily",
    enabled: false,
    sent: false,
    queued: false,
  };
}

async function loadTeamManagerDeliveryPlans(
  supabase: any,
  tenantId: string,
  tenantSlug: string,
  snapshots: Array<{ client_id: string; agency_id?: string | null }>,
): Promise<Array<PulseDeliveryPlan>> {
  const { data: roles } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("role", "team_manager");
  const userIds = Array.from(
    new Set((roles || []).map((row: any) => row.user_id).filter(Boolean)),
  );
  if (!userIds.length) {
    return [];
  }

  const [{ data: profiles }, { data: managed }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, campaigner_id, campaigners ( phone )")
      .in("id", userIds),
    supabase
      .from("user_managed_agencies")
      .select("user_id, agency_id")
      .in("user_id", userIds),
  ]);

  const agenciesByUser = new Map<string, Array<string>>();
  for (const row of managed || []) {
    if (!row.user_id || !row.agency_id) {
      continue;
    }
    agenciesByUser.set(row.user_id, [
      ...(agenciesByUser.get(row.user_id) || []),
      row.agency_id,
    ]);
  }

  return planTeamManagerPulseDeliveries(
    snapshots,
    (profiles || []).map((profile: any) => ({
      user_id: profile.id,
      full_name: profile.full_name,
      phone: profile.campaigners?.phone || null,
      agency_ids: agenciesByUser.get(profile.id) || [],
    })),
    tenantSlug,
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok");
  }
  if (!bearerAuthorized(req.headers.get("authorization"))) {
    return json({ error: "Unauthorized" }, 401);
  }
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    /* empty cron body */
  }
  if (body.retention_daily === true) {
    const retention = await runDailyClientRetention(supabase, body.tenant_id);
    return json(retention, retention.error ? 500 : 200);
  }
  // Only explicit deliver:true may send the digest — sync crons refresh snapshots only.
  // Instant alerts: see gatedInstantAlerts.
  const deliveryRequested = body.deliver === true;
  const manualDeliveryBypass =
    body.force_delivery === true && body.source === PULSE_MANUAL_TRIGGER_SOURCE;
  const previewOnlyDelivery =
    body.preview_only === true && body.source === PULSE_MANUAL_TRIGGER_SOURCE;
  const campaignerNameFilter =
    manualDeliveryBypass && typeof body.campaigner_name === "string"
      ? body.campaigner_name.trim()
      : null;
  const {
    data: settings,
    error: settingsError,
    legacySchema,
  } = await loadPulseSettings(supabase, body.tenant_id);
  if (settingsError) {
    return json({ error: settingsError.message }, 500);
  }
  if (legacySchema) {
    console.warn(
      "[campaign-pulse] pulse_alert_rules missing; instant alerts disabled until schema deployment",
    );
  }

  const results: Array<any> = [];
  for (const setting of settings || []) {
    const started = Date.now();
    const tenantId = setting.tenant_id;
    const [
      { data: ownedAgencies, error: ownedAgenciesError },
      { data: sharedAgencies, error: sharedAgenciesError },
    ] = await Promise.all([
      supabase.from("agencies").select("id").eq("tenant_id", tenantId),
      supabase
        .from("agency_tenant_access")
        .select("agency_id, source_tenant_id")
        .eq("accessing_tenant_id", tenantId),
    ]);
    if (ownedAgenciesError || sharedAgenciesError) {
      results.push({
        tenant_id: tenantId,
        error: ownedAgenciesError?.message || sharedAgenciesError?.message,
      });
      continue;
    }
    const agencyIds = Array.from(
      new Set([
        ...(ownedAgencies || []).map((agency: any) => agency.id),
        ...(sharedAgencies || []).map((agency: any) => agency.agency_id),
      ]),
    );
    // Alerts for a shared agency are recorded under the agency's source tenant.
    const alertTenantIds = Array.from(
      new Set([
        tenantId,
        ...(sharedAgencies || [])
          .map((agency: any) => agency.source_tenant_id)
          .filter(Boolean),
      ]),
    );
    const { data: clients, error: clientsError } = await supabase
      .from("clients")
      .select(
        "id, name, tenant_id, agency_id, is_ecommerce, services, pulse_no_results_days, agencies(name)",
      )
      .in(
        "agency_id",
        agencyIds.length ? agencyIds : ["00000000-0000-0000-0000-000000000000"],
      )
      .eq("status", "active")
      .order("name");
    if (clientsError) {
      results.push({ tenant_id: tenantId, error: clientsError.message });
      continue;
    }
    const { data: onboardingClientsRaw, error: onboardingClientsError } =
      await supabase
        .from("clients")
        .select("id, name, agency_id, agencies(name)")
        .in(
          "agency_id",
          agencyIds.length
            ? agencyIds
            : ["00000000-0000-0000-0000-000000000000"],
        )
        .eq("status", "onboarding")
        .order("name");
    if (onboardingClientsError) {
      results.push({
        tenant_id: tenantId,
        error: onboardingClientsError.message,
      });
      continue;
    }
    const onboardingClientIds = (onboardingClientsRaw || []).map(
      (client: any) => client.id,
    );
    const [onboardingResult, tasksResult] = onboardingClientIds.length
      ? await Promise.all([
          supabase
            .from("client_onboarding")
            .select("client_id, status, updated_at")
            .in("client_id", onboardingClientIds)
            .order("updated_at", { ascending: false }),
          supabase
            .from("tasks")
            .select("client_id, title, status, due_date, created_at")
            .in("client_id", onboardingClientIds)
            .in("status", ["open", "in_progress"])
            .order("due_date", { ascending: true, nullsFirst: false })
            .order("created_at", { ascending: true }),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
        ];
    if (onboardingResult.error || tasksResult.error) {
      results.push({
        tenant_id: tenantId,
        error: onboardingResult.error?.message || tasksResult.error?.message,
      });
      continue;
    }
    const latestOnboardingByClient = new Map<string, any>();
    for (const onboarding of onboardingResult.data || []) {
      if (!latestOnboardingByClient.has(onboarding.client_id)) {
        latestOnboardingByClient.set(onboarding.client_id, onboarding);
      }
    }
    const openTasksByClient = new Map<string, Array<any>>();
    for (const task of tasksResult.data || []) {
      openTasksByClient.set(task.client_id, [
        ...(openTasksByClient.get(task.client_id) || []),
        task,
      ]);
    }
    const onboardingClients = (onboardingClientsRaw || []).map(
      (client: any) => ({
        client_name: client.name,
        agency_name: (client.agencies as any)?.name || null,
        onboarding_status:
          latestOnboardingByClient.get(client.id)?.status || null,
        open_tasks: openTasksByClient.get(client.id) || [],
      }),
    );
    const campaignClients = (clients || []).filter(
      (client: any) => clientCampaignServices(client).size > 0,
    );
    const clientIds = campaignClients.map((client: any) => client.id);
    const tableResult = clientIds.length
      ? await supabase
          .from("crm_tables")
          .select(
            "id, client_id, name, integration_type, category, integration_settings, campaign_active, last_sync_at",
          )
          .in("client_id", clientIds)
          .in("integration_type", [...CAMPAIGN_TABLE_TYPES])
      : { data: [], error: null };
    if (tableResult.error) {
      results.push({ tenant_id: tenantId, error: tableResult.error.message });
      continue;
    }
    // Client-call freshness and alerts are additive signals: when their schema is
    // not deployed yet the pulse must still be computed and delivered.
    const callUpdateResult = clientIds.length
      ? await supabase.rpc("get_latest_client_call_updates", {
          p_client_ids: clientIds,
        })
      : { data: [], error: null };
    if (callUpdateResult.error) {
      console.warn(
        "[campaign-pulse] client call lookup unavailable",
        callUpdateResult.error.message,
      );
    }
    const clientCallDataAvailable = !callUpdateResult.error;
    const latestCallByClient = new Map<string, any>();
    for (const update of callUpdateResult.data || []) {
      latestCallByClient.set(update.client_id, update);
    }
    // Switched-off tables never feed the numbers or the campaign alerts; only
    // their recent spend is read, for report_off_spending (AIO-501).
    const reportTables = splitReportTables(
      tableResult.data || [],
      (table: any) => {
        const client = campaignClients.find(
          (item: any) => item.id === table.client_id,
        );
        return (
          !!client &&
          tableMatchesServices(table, clientCampaignServices(client))
        );
      },
    );
    const activeTablesByClient = reportTables.activeByClient;
    // Critical alerts (stopped campaigns, disapproved ads) are only reported for
    // clients that still have an active campaign table.
    const alertResult = await supabase
      .from("campaign_alerts")
      .select(
        "client_id, ad_account_id, campaign_id, campaign_name, alert_type, severity",
      )
      .in("tenant_id", alertTenantIds)
      .is("resolved_at", null)
      .order("created_at", { ascending: false })
      .limit(500);
    if (alertResult.error) {
      console.warn(
        "[campaign-pulse] campaign alerts unavailable",
        alertResult.error.message,
      );
    }
    const criticalIssues = selectPulseCriticalAlerts(
      alertResult.data || [],
      campaignClients.map((client: any) => {
        const activeTables = activeTablesByClient.get(client.id) || [];
        return {
          clientId: client.id,
          clientName: client.name,
          adAccountIds: clientAdAccountIds(activeTables),
          hasActiveCampaignTable: activeTables.length > 0,
        };
      }),
    );
    const stoppedByClient = countStoppedCampaignsByClient(criticalIssues);

    // Include EVERY active client with ppc_meta/ppc_google — never drop clients
    // because Meta activity timed out or all tables were paused.
    const reportableClients = campaignClients;
    const metaToken = await getMetaToken(supabase, tenantId);
    let metaActivityCalls = 0;
    const MAX_META_ACTIVITY_CALLS = 25;

    const now = new Date();
    // Israel full days ending yesterday, like campaign_breakdown: the 7-day window
    // and its prior week never include today's partial day.
    const windows = pulseClientWindows(now);
    const snapshots: Array<any> = [];
    // Switched-off tables that still spend, read by report_off_spending alone
    // (AIO-501): never a snapshot flag, which the digest counts and the
    // connection_lost rule matches by text.
    const offReportSpendByClient = new Map<string, Array<OffReportSpend>>();
    for (const client of reportableClients) {
      try {
        const activeTables = activeTablesByClient.get(client.id) || [];
        const tableIds = activeTables.map((table: any) => table.id);
        const metaTable = activeTables.find(
          (table: any) =>
            table.integration_type === "facebook_insights" ||
            table.integration_type === "facebook_ecommerce",
        );
        const tableSettings = metaTable?.integration_settings || {};
        const adAccountId =
          tableSettings.ad_account_id ||
          tableSettings.account_id ||
          tableSettings.meta_account_id ||
          null;
        let lastMetaChange = {
          at: null as string | null,
          type: null as string | null,
          actor: null as string | null,
          object: null as string | null,
          availability: "not_applicable",
        };
        if (metaTable) {
          const cachedActivity = cachedLastMetaActivity(tableSettings);
          if (cachedActivity) {
            lastMetaChange = cachedActivity;
          } else if (
            adAccountId &&
            metaToken &&
            metaActivityCalls < MAX_META_ACTIVITY_CALLS
          ) {
            metaActivityCalls += 1;
            lastMetaChange = await fetchLastMetaCampaignActivity(
              metaToken,
              adAccountId,
            );
          } else if (adAccountId && metaToken) {
            lastMetaChange = {
              at: null,
              type: null,
              actor: null,
              object: null,
              availability: "meta_api_skipped_budget",
            };
          } else {
            lastMetaChange = await fetchLastMetaCampaignActivity(
              metaToken,
              adAccountId,
            );
          }
        }
        // Every campaign-level row (no entity_level = campaign) since the oldest
        // window day, paged past PostgREST's 1000-row cap. A read error throws into
        // the no_data row below instead of scoring a truncated set. Scoped by
        // table_id like the sync that writes these rows (it sweeps other tenant_ids).
        const records = await fetchCampaignLevelRecords(supabase, {
          tableIds,
          sinceYmd: windows.queryStart,
        });
        // Each record counts toward its campaign's goal, as the reports show it.
        const verdictOf = reportCampaignGoalOf(records, activeTables);
        const recordsForGoal = (goal: "leads" | "ecommerce") =>
          records.filter((row: any) => verdictOf(row)?.goal === goal);
        const leadRecords = recordsForGoal("leads");
        const ecommerceRecords = recordsForGoal("ecommerce");
        const campaignBreakdown = buildPulseCampaignRows({
          records,
          tables: activeTables,
          nowYmd: jerusalemYmd(now),
          // Same cost thresholds the dashboard reads (pulse_alert_rules.manager.cost).
          alertRules: setting.pulse_alert_rules,
          // The client's full days without results before an alert (AIO-502).
          noResultsDaysByClient: noResultsDaysByClientOf(client),
        });
        const recent = records.filter(
          (row: any) =>
            row.data?.date && row.data.date >= windows.recent30Start,
        );
        // Which goals the client's running campaigns have in their reports
        // (David, AIO-494): one sales campaign makes its ROAS count.
        const goalMode = clientGoalModeOf({
          records,
          goalOf: (row) => verdictOf(row)?.goal,
          tables: activeTables,
          sinceYmd: windows.recent30Start,
        });
        const leadMetrics = computeGoalMetricsFromRecords(
          recordsThrough(leadRecords, windows.end),
          "leads",
          windows.current7Start,
          windows.previous7Start,
        );
        const ecommerceMetrics = computeGoalMetricsFromRecords(
          recordsThrough(ecommerceRecords, windows.end),
          "ecommerce",
          windows.current7Start,
          windows.previous7Start,
        );
        const spend7 = leadMetrics.spend + ecommerceMetrics.spend;
        const leads7 = leadMetrics.outcomes;
        const purchases = ecommerceMetrics.outcomes;
        const revenue = ecommerceMetrics.revenue;
        const cpl7 = leadMetrics.efficiency;
        const cplChange = leadMetrics.changePct;
        const roas = ecommerceMetrics.efficiency;
        const roasChange = ecommerceMetrics.changePct;
        const freshest =
          recent
            .map((row: any) => row.data?.date)
            .filter(Boolean)
            .sort()
            .reverse()[0] || null;
        const configuredForClient = (tableResult.data || []).filter(
          (table: any) =>
            table.client_id === client.id &&
            tableMatchesServices(table, clientCampaignServices(client)),
        );
        const latestCall = latestCallByClient.get(client.id) || null;
        const lastClientCallAt = clientCallDataAvailable
          ? latestCall?.last_client_call_at || null
          : undefined;
        // Contact indicator only (AIO-227): never part of the campaign status.
        const noRecentClientCall = resolveNoRecentClientCall(
          lastClientCallAt,
          now.getTime(),
        );
        const stoppedCount = stoppedByClient.get(client.id) || 0;
        const leadTables = goalTables(activeTables, "leads", leadRecords);
        const ecommerceTables = goalTables(
          activeTables,
          "ecommerce",
          ecommerceRecords,
        );
        const leadClassification = classifyCampaignPulseStatus({
          activeTables: leadTables,
          hasConfiguredCampaignTable:
            leadTables.length > 0 ||
            configuredForClient.some(
              (table: any) => reportTableGoal(table) === "leads",
            ),
          recentRecordCount: goalRecentRecordCount({
            records,
            goal: "leads",
            tables: leadTables,
            goalOf: (row) => verdictOf(row)?.goal,
            sinceYmd: windows.recent30Start,
          }),
          isEcommerce: false,
          spend7: leadMetrics.spend,
          leads7: leadMetrics.outcomes,
          purchases7: 0,
          roas: null,
          cplChangePct: leadMetrics.changePct,
          stoppedCampaignCount: goalMode !== "ecommerce" ? stoppedCount : 0,
          nowMs: now.getTime(),
          noResultsWindow: clientNoResultsWindow(
            client,
            leadRecords,
            "leads",
            windows.end,
          ),
        });
        const ecommerceClassification = classifyCampaignPulseStatus({
          activeTables: ecommerceTables,
          hasConfiguredCampaignTable:
            ecommerceTables.length > 0 ||
            configuredForClient.some(
              (table: any) => reportTableGoal(table) === "ecommerce",
            ),
          recentRecordCount: goalRecentRecordCount({
            records,
            goal: "ecommerce",
            tables: ecommerceTables,
            goalOf: (row) => verdictOf(row)?.goal,
            sinceYmd: windows.recent30Start,
          }),
          isEcommerce: true,
          spend7: ecommerceMetrics.spend,
          leads7: 0,
          purchases7: ecommerceMetrics.outcomes,
          roas: ecommerceMetrics.efficiency,
          cplChangePct: null,
          stoppedCampaignCount: goalMode === "ecommerce" ? stoppedCount : 0,
          nowMs: now.getTime(),
          noResultsWindow: clientNoResultsWindow(
            client,
            ecommerceRecords,
            "ecommerce",
            windows.end,
          ),
        });
        const leadStatus =
          goalMode === "ecommerce" ? null : leadClassification.status;
        const ecommerceStatus =
          goalMode === "leads" ? null : ecommerceClassification.status;
        const legacyStatus =
          goalMode === "hybrid"
            ? worstPulseStatus(
                leadClassification.status,
                ecommerceClassification.status,
              )
            : goalMode === "ecommerce"
              ? ecommerceClassification.status
              : leadClassification.status;
        const campaignStatus = campaignBreakdown.reduce(
          (current: any, campaign: any) =>
            worstPulseStatus(current, campaign.status),
          "healthy",
        );
        const status = campaignBreakdown.length
          ? worstPulseStatus(
              legacyStatus === "critical" && leadRecords.length === 0
                ? "healthy"
                : legacyStatus,
              campaignStatus,
            )
          : legacyStatus;
        // A failed read must not turn the client's row into no_data: it is
        // logged and the run raises no report_off_spending for this client.
        const offReportSpend = await loadOffReportSpend(
          supabase,
          reportTables.offByClient.get(client.id) || [],
          { start: windows.current3Start, end: windows.end },
          records,
        ).catch((offSpendError) => {
          console.error(
            "[campaign-pulse] switched-off report spend unavailable",
            client.id,
            offSpendError,
          );
          return [];
        });
        offReportSpendByClient.set(client.id, offReportSpend);
        const flags = Array.from(
          new Set([
            ...(goalMode !== "ecommerce" ? leadClassification.flags : []),
            ...(goalMode !== "leads" ? ecommerceClassification.flags : []),
            ...campaignBreakdown
              .filter((campaign: any) => campaign.status !== "healthy")
              .map(
                (campaign: any) =>
                  `${campaign.campaign_name}: ${campaign.status_reason}`,
              ),
          ]),
        );
        const stalePlatforms = Array.from(
          new Set([
            ...leadClassification.stalePlatforms,
            ...ecommerceClassification.stalePlatforms,
          ]),
        );
        const isEcommerce = goalMode === "ecommerce" || goalMode === "hybrid";
        console.log("[campaign-pulse] client classified", {
          client_id: client.id,
          client_name: client.name,
          status,
          tables: activeTables.map((table: any) => ({
            id: table.id,
            type: table.integration_type,
            campaign_active: table.campaign_active,
          })),
          recent_records: recent.length,
          is_ecommerce: isEcommerce,
          stale_platforms: stalePlatforms,
          flags,
          no_recent_client_call: noRecentClientCall,
        });
        snapshots.push({
          tenant_id: tenantId,
          agency_id: client.agency_id,
          client_id: client.id,
          calculated_at: now.toISOString(),
          data_fresh_through: freshest,
          status,
          campaign_goal_mode: goalMode,
          is_ecommerce: isEcommerce,
          lead_spend_7d: round(leadMetrics.spend),
          ecommerce_spend_7d: round(ecommerceMetrics.spend),
          spend_7d: round(spend7),
          leads_7d: round(leads7),
          cpl_7d: round(cpl7),
          cpl_change_pct: round(cplChange, 1),
          purchases_7d: round(purchases),
          revenue_7d: round(revenue),
          roas_7d: round(roas),
          roas_change_pct: round(roasChange, 1),
          lead_goal_status: leadStatus,
          ecommerce_goal_status: ecommerceStatus,
          campaign_breakdown: campaignBreakdown,
          flags,
          source: "synced_crm",
          last_meta_change_at: lastMetaChange.at,
          last_meta_change_type: lastMetaChange.type,
          last_meta_change_actor: lastMetaChange.actor,
          last_meta_change_object: lastMetaChange.object,
          meta_change_availability: lastMetaChange.availability,
          last_client_call_at: latestCall?.last_client_call_at || null,
          last_client_call_by: latestCall?.last_client_call_by || null,
          // In-memory only: derived from last_client_call_at, not a stored column.
          no_recent_client_call: noRecentClientCall,
          client_name: client.name,
          agency_name: (client.agencies as any)?.name || null,
        });
      } catch (clientError) {
        console.error(
          "[campaign-pulse] client failed — writing no_data row",
          client.id,
          clientError,
        );
        snapshots.push({
          tenant_id: tenantId,
          agency_id: client.agency_id,
          client_id: client.id,
          calculated_at: now.toISOString(),
          data_fresh_through: null,
          status: "no_data",
          campaign_goal_mode: detectCampaignGoalMode(
            activeTablesByClient.get(client.id) || [],
          ),
          is_ecommerce: !!client.is_ecommerce,
          spend_7d: 0,
          leads_7d: 0,
          lead_spend_7d: 0,
          ecommerce_spend_7d: 0,
          cpl_7d: null,
          cpl_change_pct: null,
          purchases_7d: 0,
          revenue_7d: 0,
          roas_7d: null,
          roas_change_pct: null,
          lead_goal_status: "no_data",
          ecommerce_goal_status: null,
          campaign_breakdown: [],
          flags: ["שגיאה בחישוב דופק — נסה שוב"],
          source: "synced_crm",
          last_meta_change_at: null,
          last_meta_change_type: null,
          last_meta_change_actor: null,
          last_meta_change_object: null,
          meta_change_availability: "meta_api_unavailable",
          last_client_call_at: null,
          last_client_call_by: null,
          no_recent_client_call: null,
          client_name: client.name,
          agency_name: (client.agencies as any)?.name || null,
        });
      }
    }
    const currentClientIds = snapshots.map((snapshot) => snapshot.client_id);
    let staleSnapshotsQuery = supabase
      .from("campaign_pulse_snapshots")
      .delete()
      .eq("tenant_id", tenantId);
    if (currentClientIds.length) {
      staleSnapshotsQuery = staleSnapshotsQuery.not(
        "client_id",
        "in",
        `(${currentClientIds.join(",")})`,
      );
    }
    const { error: staleSnapshotsError } = await staleSnapshotsQuery;
    if (staleSnapshotsError) {
      results.push({ tenant_id: tenantId, error: staleSnapshotsError.message });
      continue;
    }
    if (snapshots.length) {
      const rows = snapshots.map(
        ({
          client_name: _c,
          agency_name: _a,
          no_recent_client_call: _n,
          ...row
        }) => row,
      );
      let { error } = await supabase
        .from("campaign_pulse_snapshots")
        .upsert(rows, { onConflict: "tenant_id,client_id" });
      if (error && /last_client_call|campaign_breakdown/.test(error.message)) {
        // Additive columns may lag an Edge deployment — keep the legacy snapshot available.
        console.warn(
          "[campaign-pulse] additive snapshot columns missing, writing legacy rows",
        );
        const legacyRows = rows.map(
          ({
            last_client_call_at: _at,
            last_client_call_by: _by,
            campaign_breakdown: _campaigns,
            ...row
          }) => row,
        );
        const retry = await supabase
          .from("campaign_pulse_snapshots")
          .upsert(legacyRows, { onConflict: "tenant_id,client_id" });
        error = retry.error;
      }
      if (error) {
        results.push({ tenant_id: tenantId, error: error.message });
        continue;
      }
    }
    const { data: tenantRow } = await supabase
      .from("tenants")
      .select("slug, name")
      .eq("id", tenantId)
      .maybeSingle();
    const tenantSlug = tenantRow?.slug || tenantId;
    const report = await loadCarmenReportRecipients(supabase, tenantId);
    if (report.error) {
      console.error(
        "[campaign-pulse] report recipients unavailable",
        tenantId,
        report.error,
      );
    }
    const queueToPhone = (message: string, phone: string) =>
      queuePulseWhatsApp(supabase, tenantId, tenantSlug, message, phone);
    // The org's own lost connections join its connection_lost alerts (AIO-342).
    const openDisconnects = await loadOpenIntegrationDisconnects(
      supabase,
      tenantId,
    );
    let instantAlerts = noInstantAlerts();
    if (snapshots.length || openDisconnects.disconnects.length) {
      try {
        instantAlerts = await gatedInstantAlerts(setting, body, {
          supabase,
          tenantId,
          tenantSlug,
          orgName: tenantRow?.name || tenantSlug,
          reportRecipients: report.recipients,
          snapshots: snapshots.map((snapshot) => ({
            ...snapshot,
            off_report_spend: offReportSpendByClient.get(snapshot.client_id),
          })),
          criticalIssues,
          disconnects: openDisconnects.disconnects,
          rules: setting.pulse_alert_rules,
          queueWhatsApp: (message, chatId) =>
            queuePulseWhatsApp(supabase, tenantId, tenantSlug, message, chatId),
        });
      } catch (instantAlertError) {
        console.warn(
          "[campaign-pulse] instant alerts failed",
          tenantId,
          instantAlertError,
        );
      }
    }
    const dashboardUrl = buildPulseDashboardAbsoluteUrl(tenantSlug);
    const digest = buildPulseWhatsAppDigest(
      snapshots,
      dashboardUrl,
      criticalIssues,
    );
    // aios#1752: the latest full picture waits in the shared memory of whoever Carmen reports to.
    if (snapshots.length) {
      await rememberPulseDigest(supabase, {
        tenantId,
        recipients: report.recipients,
        digest,
        fullOrg: !previewOnlyDelivery && !campaignerNameFilter,
      });
    }
    let sent = false;
    let deliveryClaimed = false;
    const scopedDeliveries: Array<any> = [];
    if (deliveryRequested && setting.campaign_pulse_enabled) {
      if (manualDeliveryBypass) {
        deliveryClaimed = true;
      } else {
        const claim = await supabase.rpc("claim_campaign_pulse_delivery", {
          p_tenant_id: tenantId,
        });
        deliveryClaimed = claim.data === true && !claim.error;
        if (claim.error) {
          console.error(
            "Failed to claim campaign pulse delivery:",
            claim.error.message,
          );
        }
      }
    }
    if (deliveryClaimed || instantAlerts.sent > 0) {
      warnListUnreachable("campaign-pulse", tenantId, report);
    }
    if (deliveryClaimed) {
      // Full-tenant digest to everyone the organization's Carmen reports to.
      const reportDigest = await deliverReportDigest({
        tenantId,
        recipients: report.recipients,
        digest,
        queue: queueToPhone,
        previewOnly: previewOnlyDelivery,
        campaignerName: campaignerNameFilter,
      });
      scopedDeliveries.push(...reportDigest.entries);
      sent = reportDigest.sent;

      const deliverToCampaigners =
        setting.campaign_pulse_deliver_to_campaigners === true;
      const deliverToManagers =
        setting.campaign_pulse_deliver_to_team_managers === true &&
        !campaignerNameFilter;
      if (deliverToCampaigners || deliverToManagers) {
        const snapshotClientIds = snapshots.map(
          (snapshot) => snapshot.client_id,
        );
        const plans: Array<PulseDeliveryPlan> = [];

        if (deliverToCampaigners && snapshotClientIds.length) {
          const [{ data: links }, { data: campaigners }] = await Promise.all([
            supabase
              .from("client_team")
              .select("campaigner_id, client_id")
              .in("client_id", snapshotClientIds),
            supabase
              .from("campaigners")
              .select("id, full_name, phone")
              .eq("tenant_id", tenantId)
              .eq("active", true),
          ]);
          plans.push(
            ...planCampaignerPulseDeliveries(
              snapshots,
              links || [],
              campaigners || [],
              tenantSlug,
            ),
          );

          const missingPhoneCampaigners = filterMissingPhoneCampaignersByName(
            findCampaignersMissingPulsePhone(
              snapshots,
              links || [],
              campaigners || [],
              tenantSlug,
            ),
            campaignerNameFilter,
          );
          const missingPhoneAlert = previewOnlyDelivery
            ? null
            : await deliverMissingPhoneAlert({
                recipients: report.recipients,
                campaigners: missingPhoneCampaigners,
                tenantLabel: tenantSlug,
                queue: queueToPhone,
              });
          if (missingPhoneAlert) {
            scopedDeliveries.push(missingPhoneAlert.entry);
            if (missingPhoneAlert.sent) {
              sent = true;
            }
          }
        }

        if (deliverToManagers) {
          plans.push(
            ...(await loadTeamManagerDeliveryPlans(
              supabase,
              tenantId,
              tenantSlug,
              snapshots,
            )),
          );
        }

        const mergedPlans = filterPulsePlansByCampaignerName(
          mergePulseDeliveryPlans(plans),
          campaignerNameFilter || "",
        );
        const recipientDeliveries = await deliverScopedPulseRecipients({
          plans: mergedPlans,
          snapshots,
          dashboardUrl,
          tenantSlug,
          previewPhone: setting.campaign_pulse_preview_phone || null,
          previewOnly: previewOnlyDelivery,
          reportDigest,
          queue: queueToPhone,
        });
        scopedDeliveries.push(...recipientDeliveries);
        if (!sent) {
          sent = previewOnlyDelivery
            ? recipientDeliveries.some(
                (row) => row.type === "preview" && row.queued === true,
              )
            : recipientDeliveries.some(
                (row) => row.type !== "preview" && row.queued === true,
              );
        }
      }

      if (!sent) {
        await supabase
          .from("tenant_heartbeat_settings")
          .update({ campaign_pulse_last_sent_at: null })
          .eq("tenant_id", tenantId);
      }
    }
    await supabase.from("heartbeat_logs").insert({
      tenant_id: tenantId,
      tasks_reviewed: snapshots.length,
      actions_taken: [
        {
          type: "deterministic_campaign_pulse",
          sent,
          ai_used: false,
          external_api_calls: metaActivityCalls,
          dashboard_url: dashboardUrl,
          clients_checked: snapshots.length,
          report_recipients_skipped: report.skipped,
          report_recipients_list_unreachable: report.listUnreachable,
          report_recipients_error: report.error,
          scoped_deliveries: scopedDeliveries,
          instant_alerts: instantAlerts,
          open_disconnects: openDisconnects.disconnects.length,
          open_disconnects_error: openDisconnects.error,
        },
      ],
      summary: digest,
      duration_ms: Date.now() - started,
    });
    results.push({
      tenant_id: tenantId,
      clients: snapshots.length,
      instant_alerts: instantAlerts,
      onboarding_clients: onboardingClients.length,
      onboarding_open_tasks: onboardingClients.reduce(
        (total: number, client: any) => total + client.open_tasks.length,
        0,
      ),
      sent,
      scoped_deliveries: scopedDeliveries,
      delivery_channel: "carmen_direct",
      delivery_requested: deliveryRequested,
      skipped_duplicate_delivery:
        deliveryRequested &&
        setting.campaign_pulse_enabled &&
        !manualDeliveryBypass &&
        !deliveryClaimed,
      ai_used: false,
      external_api_calls: metaActivityCalls,
    });
  }
  const success = results.every((result) => !result.error);
  return json(
    { success, results, schema_degraded: legacySchema },
    success ? 200 : 500,
  );
});
