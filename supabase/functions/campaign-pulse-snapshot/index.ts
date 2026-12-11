/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  buildPulseDashboardAbsoluteUrl,
  countStoppedCampaignsByClient,
} from "../_shared/campaign-pulse.ts";
import {
  loadCarmenReportRecipients,
  warnListUnreachable,
} from "../_shared/carmen-report-recipients/load.ts";
import {
  deliverMissingPhoneAlert,
  deliverReportDigest,
} from "./report-digest.ts";
import { keptDigest } from "./remember-pulse.ts";
import { deliverScopedPulseRecipients } from "./scoped-delivery.ts";
import { getMetaToken } from "./meta-token.ts";
import { clientCampaignServices } from "./context.ts";
import { loadTenantAgencies } from "./tenant/agencies.ts";
import { loadActiveClients } from "./tenant/clients.ts";
import { loadOnboardingClients } from "./tenant/onboarding.ts";
import { loadClientReportTables } from "./tenant/report-tables.ts";
import { loadLatestClientCalls } from "./tenant/client-calls.ts";
import { loadCriticalIssues } from "./tenant/critical-issues.ts";
import { bearerAuthorized } from "./request/auth.ts";
import { runDailyClientRetention } from "./retention.ts";
import { queuePulseWhatsApp } from "./delivery/queue-whatsapp.ts";
import { loadTeamManagerDeliveryPlans } from "./delivery/team-managers.ts";
import {
  mergePulseDeliveryPlans,
  planCampaignerPulseDeliveries,
  findCampaignersMissingPulsePhone,
  filterPulsePlansByCampaignerName,
  filterMissingPhoneCampaignersByName,
  type PulseDeliveryPlan,
} from "./delivery/plans.ts";
import { PULSE_MANUAL_TRIGGER_SOURCE } from "../_shared/pulse/manual-trigger-source.ts";
import { gatedInstantAlerts, noInstantAlerts } from "./instant-alerts-gate.ts";
import { loadOpenIntegrationDisconnects } from "../_shared/pulse/connection-disconnects.ts";
import { loadPulseSettings } from "../_shared/pulse-settings.mjs";
import { pulseClientWindows } from "./client-windows.ts";
import { buildClientSnapshot } from "./client/client-snapshot.ts";
import { noDataSnapshot } from "./client/no-data-row.ts";
import type { ClientPulseContext } from "./client/client-context.ts";
import type { OffReportSpend } from "../_shared/pulse/report-off-spending.ts";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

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
    const retention = await runDailyClientRetention();
    return json(retention);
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
    const agencies = await loadTenantAgencies(supabase, tenantId);
    if ("error" in agencies) {
      results.push({ tenant_id: tenantId, error: agencies.error });
      continue;
    }
    const { agencyIds, alertTenantIds } = agencies;
    const active = await loadActiveClients(supabase, agencyIds);
    if ("error" in active) {
      results.push({ tenant_id: tenantId, error: active.error });
      continue;
    }
    const onboarding = await loadOnboardingClients(supabase, agencyIds);
    if ("error" in onboarding) {
      results.push({ tenant_id: tenantId, error: onboarding.error });
      continue;
    }
    const { onboardingClients } = onboarding;
    const campaignClients = active.clients.filter(
      (client: any) => clientCampaignServices(client).size > 0,
    );
    const clientIds = campaignClients.map((client: any) => client.id);
    const tables = await loadClientReportTables(supabase, campaignClients);
    if ("error" in tables) {
      results.push({ tenant_id: tenantId, error: tables.error });
      continue;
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
    const stoppedByClient = countStoppedCampaignsByClient(criticalIssues);

    // Include EVERY active client with ppc_meta/ppc_google — never drop clients
    // because Meta activity timed out or all tables were paused.
    const reportableClients = campaignClients;
    const metaToken = await getMetaToken(supabase, tenantId);
    const now = new Date();
    // Israel full days ending yesterday, like campaign_breakdown: the 7-day window
    // and its prior week never include today's partial day.
    const windows = pulseClientWindows(now);
    const snapshots: Array<any> = [];
    const offReportSpendByClient = new Map<string, Array<OffReportSpend>>();
    const clientContext: ClientPulseContext = {
      supabase,
      tenantId,
      setting,
      now,
      windows,
      metaToken,
      metaBudget: { calls: 0 },
      reportTables,
      activeTablesByClient,
      latestCallByClient,
      clientCallDataAvailable,
      stoppedByClient,
      offReportSpendByClient,
    };
    for (const client of reportableClients) {
      try {
        snapshots.push(await buildClientSnapshot(clientContext, client));
      } catch (clientError) {
        console.error(
          "[campaign-pulse] client failed — writing no_data row",
          client.id,
          clientError,
        );
        snapshots.push(noDataSnapshot(clientContext, client));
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
    const fullOrg = !previewOnlyDelivery && !campaignerNameFilter;
    const pulse = { snapshots, dashboardUrl, criticalIssues, fullOrg };
    const digest = await keptDigest(supabase, tenantId, report, pulse);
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
          external_api_calls: clientContext.metaBudget.calls,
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
      external_api_calls: clientContext.metaBudget.calls,
    });
  }
  const success = results.every((result) => !result.error);
  return json(
    { success, results, schema_degraded: legacySchema },
    success ? 200 : 500,
  );
});
