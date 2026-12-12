/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  filterMissingPhoneCampaignersByName,
  filterPulsePlansByCampaignerName,
  findCampaignersMissingPulsePhone,
  mergePulseDeliveryPlans,
  planCampaignerPulseDeliveries,
  type PulseDeliveryPlan,
} from "../delivery/plans.ts";
import { loadTeamManagerDeliveryPlans } from "../delivery/team-managers.ts";
import {
  deliverMissingPhoneAlert,
  type ReportDigestResult,
} from "../report-digest.ts";
import { deliverScopedPulseRecipients } from "../scoped-delivery.ts";
import type { RunFlags } from "./flags.ts";
import type { loadOrgReport } from "./org-report.ts";

type ScopedInput = {
  supabase: any;
  tenantId: string;
  setting: any;
  flags: RunFlags;
  org: Awaited<ReturnType<typeof loadOrgReport>>;
  snapshots: Array<any>;
  dashboardUrl: string;
  reportDigest: ReportDigestResult;
};

/**
 * The pulse for each campaigner's and team manager's own clients, when the
 * org turned them on. `sent` is true when a real message (or, on a preview
 * run, a preview) was queued.
 */
export async function deliverScopedPulse(
  input: ScopedInput,
): Promise<{ entries: Array<any>; sent: boolean }> {
  const { supabase, tenantId, setting, flags, org, snapshots } = input;
  const { tenantSlug } = org;
  const entries: Array<any> = [];
  const deliverToCampaigners =
    setting.campaign_pulse_deliver_to_campaigners === true;
  const deliverToManagers =
    setting.campaign_pulse_deliver_to_team_managers === true &&
    !flags.campaignerNameFilter;
  if (!deliverToCampaigners && !deliverToManagers) {
    return { entries, sent: false };
  }
  const snapshotClientIds = snapshots.map((snapshot) => snapshot.client_id);
  const plans: Array<PulseDeliveryPlan> = [];
  let sent = false;
  if (deliverToCampaigners && snapshotClientIds.length) {
    const campaigners = await campaignerPlans(input, snapshotClientIds);
    plans.push(...campaigners.plans);
    if (campaigners.missingPhoneAlert) {
      entries.push(campaigners.missingPhoneAlert.entry);
      sent = campaigners.missingPhoneAlert.sent;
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
  const recipientDeliveries = await deliverScopedPulseRecipients({
    plans: filterPulsePlansByCampaignerName(
      mergePulseDeliveryPlans(plans),
      flags.campaignerNameFilter || "",
    ),
    snapshots,
    dashboardUrl: input.dashboardUrl,
    tenantSlug,
    previewPhone: setting.campaign_pulse_preview_phone || null,
    previewOnly: flags.previewOnlyDelivery,
    reportDigest: input.reportDigest,
    queue: org.queueToPhone,
  });
  entries.push(...recipientDeliveries);
  const queued = recipientDeliveries.some(
    (row) =>
      (flags.previewOnlyDelivery
        ? row.type === "preview"
        : row.type !== "preview") && row.queued === true,
  );
  return { entries, sent: sent || queued };
}

/**
 * Each campaigner's plan for their clients, and the alert about campaigners
 * the pulse cannot reach for lack of a phone (none on a preview run).
 */
async function campaignerPlans(input: ScopedInput, clientIds: Array<string>) {
  const { supabase, tenantId, flags, org, snapshots } = input;
  const [{ data: links }, { data: campaigners }] = await Promise.all([
    supabase
      .from("client_team")
      .select("campaigner_id, client_id")
      .in("client_id", clientIds),
    supabase
      .from("campaigners")
      .select("id, full_name, phone")
      .eq("tenant_id", tenantId)
      .eq("active", true),
  ]);
  const plans = planCampaignerPulseDeliveries(
    snapshots,
    links || [],
    campaigners || [],
    org.tenantSlug,
  );
  const missingPhoneCampaigners = filterMissingPhoneCampaignersByName(
    findCampaignersMissingPulsePhone(
      snapshots,
      links || [],
      campaigners || [],
      org.tenantSlug,
    ),
    flags.campaignerNameFilter,
  );
  const missingPhoneAlert = flags.previewOnlyDelivery
    ? null
    : await deliverMissingPhoneAlert({
        recipients: org.report.recipients,
        campaigners: missingPhoneCampaigners,
        tenantLabel: org.tenantSlug,
        queue: org.queueToPhone,
      });
  return { plans, missingPhoneAlert };
}
