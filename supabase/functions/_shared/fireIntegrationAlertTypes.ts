export type AlertType = "disconnected" | "blocked" | "reconnected";

export interface FireIntegrationAlertInput {
  tenant_id: string;
  provider: string; // e.g. 'facebook', 'google_ads', 'google_analytics', 'gsc', 'gmail', 'telegram', 'green_api', 'manychat'
  alert_type: AlertType;
  account_id?: string | null;
  account_name?: string | null;
  client_id?: string | null;
  client_name?: string | null;
  reason?: string | null;
  /** Throttle window in hours. Default 6. Pass 0 to disable throttle. */
  throttleHours?: number;
}
