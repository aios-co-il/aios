/** A stored report row; Meta and Google syncs name the same metric differently. */
export type AlertRecord = { data?: Record<string, unknown> | null };

/** The ad account settings a table keeps from its sync. */
export type AlertIntegrationSettings = {
  account_status?: string;
  account_disable_reason?: string;
} | null;

/** A report_alerts row: when a metric of a table should raise a banner. */
export interface ReportAlert {
  id: string;
  name: string;
  metric: string;
  comparison_type: string;
  operator: string;
  threshold: number;
  is_percentage: boolean;
  is_active: boolean;
}

/** An alert that fired, for one campaign or for the whole account. */
export interface TriggeredAlert {
  alert: ReportAlert;
  campaignId?: string;
  campaignName?: string;
  currentValue: number;
  previousValue: number;
  changePercent: number;
  isNegative: boolean;
  isBlocking: boolean;
  blockingReason?: string;
}
