/** The org's instant pulse alert switches (pulse_alert_rules) and their defaults. */

export type PulseAlertRuleType =
  | "no_contact"
  | "cpl_spike"
  | "connection_lost"
  | "campaign_exception"
  | "report_off_spending";

export type PulseAlertRules = {
  instant_wa_enabled?: boolean;
  /**
   * WhatsApp only the critical findings (default): an org's lost connection
   * and the platform's own stops (billing, disabled account, disapproved ad,
   * stopped campaign). Campaign exceptions, stale syncs, missing tables, CPL
   * spikes, off reports that spend and missing contact stay on the dashboard
   * and in the daily pulse.
   */
  instant_wa_critical_only?: boolean;
  no_contact_enabled?: boolean;
  no_contact_days?: number;
  cpl_spike_enabled?: boolean;
  cpl_spike_pct?: number;
  disconnected_enabled?: boolean;
  /** A switched-off report whose campaigns still spend (AIO-501). */
  report_off_spending_enabled?: boolean;
};

const DEFAULT_NO_CONTACT_DAYS = 14;
const DEFAULT_CPL_SPIKE_PCT = 50;

export const DEFAULT_PULSE_ALERT_RULES: PulseAlertRules = {
  instant_wa_enabled: true,
  instant_wa_critical_only: true,
  no_contact_enabled: true,
  no_contact_days: DEFAULT_NO_CONTACT_DAYS,
  cpl_spike_enabled: true,
  cpl_spike_pct: DEFAULT_CPL_SPIKE_PCT,
  disconnected_enabled: true,
  report_off_spending_enabled: true,
};

/** The org's stored rules with every missing or invalid field defaulted. */
export function parsePulseAlertRules(raw: unknown): PulseAlertRules {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PULSE_ALERT_RULES };
  }
  const input = raw as Record<string, unknown>;
  return {
    instant_wa_enabled: input.instant_wa_enabled !== false,
    instant_wa_critical_only: input.instant_wa_critical_only !== false,
    no_contact_enabled: input.no_contact_enabled !== false,
    no_contact_days: Math.max(
      1,
      Number(input.no_contact_days) || DEFAULT_NO_CONTACT_DAYS,
    ),
    cpl_spike_enabled: input.cpl_spike_enabled !== false,
    cpl_spike_pct: Math.max(
      1,
      Number(input.cpl_spike_pct) || DEFAULT_CPL_SPIKE_PCT,
    ),
    disconnected_enabled: input.disconnected_enabled !== false,
    report_off_spending_enabled: input.report_off_spending_enabled !== false,
  };
}

/**
 * With instant_wa_critical_only on, the client rules that are never critical
 * (no contact, CPL spike, off report spending) are off whatever their switch.
 */
export function criticalOnlyRules(rules: PulseAlertRules): PulseAlertRules {
  const allFindings = !rules.instant_wa_critical_only;
  return {
    ...rules,
    no_contact_enabled: allFindings && rules.no_contact_enabled,
    cpl_spike_enabled: allFindings && rules.cpl_spike_enabled,
    report_off_spending_enabled:
      allFindings && rules.report_off_spending_enabled,
  };
}
