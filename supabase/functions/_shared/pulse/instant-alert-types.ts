/** What instant pulse alerts are made from and turned into. */
import type { Json } from "../database.types.ts";
import type { PulseAlertRuleType } from "./alert-rules.ts";
import type { OffReportSpend } from "./report-off-spending.ts";

export type PulseInstantAlertCandidate = {
  /** The client the finding is about; null for the org's lost connection. */
  client_id: string | null;
  client_name: string;
  rule_type: PulseAlertRuleType;
  /** The alert's line in its section of the run message, built by code. */
  line: string;
  campaign_key?: string | null;
  fingerprint?: string | null;
  severity_score?: number | null;
  evidence?: { [key: string]: Json | undefined };
  /** connection_lost only: may go out on Shabbat (see isRealConnectionLoss). */
  shabbat_critical?: boolean;
  /**
   * A lost connection only: when the disconnect began. Its dedupe reaches
   * back to then, so it is sent once however long it lasts.
   */
  open_since?: string | null;
  /** The user ids the alert is only for, or for everyone but; unset is everyone. */
  audience?: { only: Array<string> } | { except: Array<string> };
};

export type PulseSnapshotAlertInput = {
  client_id: string;
  client_name?: string | null;
  status?: string | null;
  cpl_change_pct?: number | null;
  flags?: Array<string> | null;
  last_client_call_at?: string | null;
  campaign_goal_mode?: string | null;
  lead_goal_status?: string | null;
  ecommerce_goal_status?: string | null;
  agency_id?: string | null;
  campaign_breakdown?: Array<{
    campaign_key?: string | null;
    campaign_name?: string | null;
    goal?: string | null;
    status_reason?: string | null;
    alert_eligible?: boolean | null;
    /** The client's no-results window the row was judged with (AIO-502). */
    no_results_days?: number | null;
    target_kind?: string | null;
    target_value?: number | null;
    /** "approved" (default) or "carmen_market" — named in the alert text. */
    target_source?: string | null;
    efficiency_3d?: number | null;
    efficiency_7d?: number | null;
    spend_3d?: number | null;
    outcomes_3d?: number | null;
    trend_3d_pct?: number | null;
    trend_7d_pct?: number | null;
    data_fresh_through?: string | null;
    last_change_at?: string | null;
  }> | null;
  /** Switched-off report tables that spent in the last 3 full days (AIO-501). */
  off_report_spend?: Array<OffReportSpend> | null;
  /** User ids ad-account-watch already tells when the client's ad account stops. */
  account_watcher_ids?: Array<string> | null;
};

export type CriticalIssueLike = {
  clientId: string;
  clientName?: string | null;
  alertType?: string | null;
  /** The alert type's Hebrew label (selectPulseCriticalAlerts). */
  label?: string | null;
  campaignName?: string | null;
};

export type QueueWhatsApp = (
  message: string,
  chatId: string | null,
) => Promise<boolean>;
