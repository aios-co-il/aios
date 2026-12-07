import {
  deliverInstantPulseAlerts,
  type InstantPulseAlertsInput,
  parsePulseAlertRules,
} from "../_shared/pulse-instant-alerts.ts";
import { PULSE_MANUAL_TRIGGER_SOURCE } from "../_shared/pulse/manual-trigger-source.ts";

export type InstantPulseAlertsGate =
  | { run: true; reason: null }
  | {
      run: false;
      reason:
        | "skip_instant_alerts"
        | "preview_only"
        | "manual_trigger"
        | "pulse_disabled"
        | "instant_wa_disabled";
    };

/** Why a run that passed the gate still sent nothing: another run held the tenant. */
type InstantPulseAlertsSuppressed =
  Exclude<InstantPulseAlertsGate["reason"], null> | "concurrent_run";

/**
 * One instant-alert run per tenant at a time. Concurrent snapshot refreshes
 * each read the alert log before any of them wrote it, and sent the same alert.
 */
export type InstantAlertsRunLock = {
  claim: (tenantId: string) => Promise<boolean>;
  release: (tenantId: string) => Promise<void>;
};

/** The part of the Supabase client the run lock calls. */
type RpcClient = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/** How long a run may hold the tenant before the next run may take it. */
const RUN_LOCK_SECONDS = 180;

type InstantPulseAlertResult = Awaited<
  ReturnType<typeof deliverInstantPulseAlerts>
> & {
  /** Why the run sent nothing at all, when the gate or the run lock stopped it. */
  suppressed?: InstantPulseAlertsSuppressed;
};

/** The tenant_heartbeat_settings fields the gate reads. */
type PulseAlertSetting = {
  campaign_pulse_enabled?: unknown;
  pulse_alert_rules?: unknown;
};

/** The campaign-pulse-snapshot request body. */
type SnapshotRequest = Record<string, unknown> | null | undefined;

/**
 * campaign-pulse-snapshot's way to send instant alerts: applies the gate to
 * the tenant's setting and the request, then delivers.
 */
export async function gatedInstantAlerts(
  setting: PulseAlertSetting,
  body: SnapshotRequest,
  input: InstantPulseAlertsInput,
  lock: InstantAlertsRunLock = databaseRunLock(input.supabase),
): Promise<InstantPulseAlertResult> {
  const gate = instantPulseAlertsGate(setting, body);
  if (!gate.run) {
    return { ...noInstantAlerts(), suppressed: gate.reason };
  }

  if (!(await lock.claim(input.tenantId))) {
    return { ...noInstantAlerts(), suppressed: "concurrent_run" };
  }
  try {
    return await deliverInstantPulseAlerts(input);
  } finally {
    await lock.release(input.tenantId);
  }
}

/**
 * The run lock on tenant_heartbeat_settings (claim_instant_pulse_alerts_run).
 * A failed claim is logged and the run goes ahead, as before the lock existed,
 * so a missing function during a rolling deploy cannot silence alerts.
 */
export function databaseRunLock(supabase: RpcClient): InstantAlertsRunLock {
  return {
    claim: async (tenantId) => {
      const { data, error } = await supabase.rpc(
        "claim_instant_pulse_alerts_run",
        { p_tenant_id: tenantId, p_seconds: RUN_LOCK_SECONDS },
      );
      if (error) {
        console.error(
          "[campaign-pulse] instant alert run lock failed; sending unlocked",
          tenantId,
          error.message,
        );
        return true;
      }
      return data === true;
    },
    release: async (tenantId) => {
      const { error } = await supabase.rpc("release_instant_pulse_alerts_run", {
        p_tenant_id: tenantId,
      });
      if (error) {
        console.error(
          "[campaign-pulse] instant alert run lock release failed; it expires on its own",
          tenantId,
          error.message,
        );
      }
    },
  };
}

/** The result when no instant alert ran (no snapshots, or delivery threw). */
export function noInstantAlerts(): InstantPulseAlertResult {
  return { sent: 0, skipped: 0, messages: 0, candidates: 0, held: 0 };
}

/**
 * Instant alerts run on a snapshot refresh only when the tenant has the pulse
 * on, the instant WhatsApp switch on, and the request is a real refresh: not a
 * preview, not the manual trigger, and not a caller that asked for a refresh
 * without alerts (`skip_instant_alerts: true`).
 */
export function instantPulseAlertsGate(
  setting: PulseAlertSetting,
  body: SnapshotRequest,
): InstantPulseAlertsGate {
  const request = body || {};
  if (request.skip_instant_alerts === true) {
    return { run: false, reason: "skip_instant_alerts" };
  }
  if (request.preview_only === true) {
    return { run: false, reason: "preview_only" };
  }
  if (request.source === PULSE_MANUAL_TRIGGER_SOURCE) {
    return { run: false, reason: "manual_trigger" };
  }
  if (setting.campaign_pulse_enabled !== true) {
    return { run: false, reason: "pulse_disabled" };
  }
  const rules = setting.pulse_alert_rules;
  if (
    !rules ||
    typeof rules !== "object" ||
    parsePulseAlertRules(rules).instant_wa_enabled !== true
  ) {
    return { run: false, reason: "instant_wa_disabled" };
  }
  return { run: true, reason: null };
}
