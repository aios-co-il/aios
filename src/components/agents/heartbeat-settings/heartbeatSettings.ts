import type { Tables } from "@/integrations/supabase/types";

export const DEFAULT_ALLOWED_ACTIONS = [
  "reminders",
  "status_update",
  "daily_summary",
];

export const ALLOWED_ACTION_OPTIONS = [
  { key: "reminders", label: "תזכורות WhatsApp", icon: "💬" },
  { key: "status_update", label: "עדכון סטטוס", icon: "🔄" },
  { key: "daily_summary", label: "סיכום יומי", icon: "📊" },
];

// Generated Supabase types lag behind the pulse delivery/rules columns.
export type HeartbeatSettingsRow = Tables<"tenant_heartbeat_settings"> & {
  campaign_pulse_deliver_to_campaigners?: boolean | null;
  campaign_pulse_deliver_to_team_managers?: boolean | null;
  pulse_alert_rules?: unknown;
};

export type HeartbeatSettingsInput = {
  enabled: boolean;
  interval_hours: number;
  active_hours_start: number;
  active_hours_end: number;
  allowed_actions: Array<string>;
  campaign_pulse_enabled?: boolean;
  campaign_pulse_weekly_digest_enabled?: boolean;
  campaign_pulse_deliver_to_campaigners?: boolean;
  campaign_pulse_deliver_to_team_managers?: boolean;
  // The full stored JSON: alert rules plus keys this screen does not edit.
  pulse_alert_rules?: Record<string, unknown>;
};

/** The stored allowed actions, or the defaults when none are stored. */
export function allowedActionsOf(row: HeartbeatSettingsRow | null | undefined) {
  return (row?.allowed_actions as Array<string>) || DEFAULT_ALLOWED_ACTIONS;
}

/** Fields sent with every save (same fallbacks as the stored defaults). */
export function coreSettingsOf(row: HeartbeatSettingsRow | null | undefined) {
  return {
    enabled: row?.enabled || false,
    interval_hours: row?.interval_hours || 8,
    active_hours_start: row?.active_hours_start || 7,
    active_hours_end: row?.active_hours_end || 22,
    allowed_actions: allowedActionsOf(row),
  };
}

/** Campaign pulse fields, sent by the campaign-pulse controls only. */
export function campaignPulseSettingsOf(
  row: HeartbeatSettingsRow | null | undefined,
) {
  return { campaign_pulse_enabled: row?.campaign_pulse_enabled || false };
}

/** Who gets the pulse, sent by the delivery switches only. */
export function campaignPulseDeliveryOf(
  row: HeartbeatSettingsRow | null | undefined,
) {
  return {
    campaign_pulse_deliver_to_campaigners:
      row?.campaign_pulse_deliver_to_campaigners === true,
    campaign_pulse_deliver_to_team_managers:
      row?.campaign_pulse_deliver_to_team_managers === true,
  };
}
