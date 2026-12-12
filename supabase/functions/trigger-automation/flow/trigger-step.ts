import { impliedStatusKind } from "../../_shared/automation-status/triggers.ts";
import { validateFlowTriggerConfig } from "./trigger-match/validate-flow-trigger.ts";

/** Whether a trigger step's type fits the incoming event type. */
function triggerTypeMatches(step: any, incomingType: string | undefined) {
  const action = step.action_type;
  if (!action || !incomingType) {
    return true;
  }
  if (action === incomingType) {
    return true;
  }
  return (
    action === "carmen_whatsapp_session" &&
    incomingType === "whatsapp_message_received"
  );
}

/**
 * Several triggers share one flow (OR). The trigger whose type and status
 * list both match this event, or undefined.
 */
export function matchingTriggerStep(
  triggerSteps: Array<any>,
  incomingType: string | undefined,
  payloadData: any,
) {
  const carmenSessionActive = Boolean(
    payloadData?._carmen_session_id && !payloadData?._carmen_session_ended,
  );
  return triggerSteps.find((step: any) => {
    if (!triggerTypeMatches(step, incomingType)) {
      return false;
    }
    return validateFlowTriggerConfig(
      step.configuration || {},
      {
        ...payloadData,
        status_kind:
          payloadData?.status_kind || impliedStatusKind(step.action_type),
      },
      carmenSessionActive,
    ).matches;
  });
}
