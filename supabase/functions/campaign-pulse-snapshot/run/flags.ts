/* eslint-disable @typescript-eslint/no-explicit-any */
import { PULSE_MANUAL_TRIGGER_SOURCE } from "../../_shared/pulse/manual-trigger-source.ts";

/** How a run may deliver, read from its body. */
export type RunFlags = {
  deliveryRequested: boolean;
  manualDeliveryBypass: boolean;
  previewOnlyDelivery: boolean;
  campaignerNameFilter: string | null;
};

/**
 * Only explicit deliver:true may send the digest: sync crons refresh
 * snapshots only. Instant alerts: see gatedInstantAlerts.
 */
export function runFlagsOf(body: any): RunFlags {
  const manualDeliveryBypass =
    body.force_delivery === true && body.source === PULSE_MANUAL_TRIGGER_SOURCE;
  return {
    deliveryRequested: body.deliver === true,
    manualDeliveryBypass,
    previewOnlyDelivery:
      body.preview_only === true && body.source === PULSE_MANUAL_TRIGGER_SOURCE,
    campaignerNameFilter:
      manualDeliveryBypass && typeof body.campaigner_name === "string"
        ? body.campaigner_name.trim()
        : null,
  };
}
