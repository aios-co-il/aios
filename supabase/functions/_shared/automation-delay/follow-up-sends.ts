// Finds the messages a flow sends to a lead or client right after a delay step.
import type { Tables } from "../database.types.ts";

/** The columns of a flow step this reads. */
export type FollowUpStep = Pick<
  Tables<"automation_flow_steps">,
  "id" | "parent_step_id" | "step_type" | "action_type" | "configuration"
>;

type StepConfig = Record<string, unknown>;

/**
 * Step types that send a WhatsApp message or an email, each with whether its
 * settings send only to recipients typed into the step (the team's own number,
 * group or address), read as the step's sender reads them.
 */
const SENDS: ReadonlyMap<string, (config: StepConfig) => boolean> = new Map([
  ["send_greenapi_message", lineSendIsFixed],
  ["send_manus_message", lineSendIsFixed],
  ["send_meta_whatsapp_message", isManualPhone],
  ["email", (config: StepConfig) => listIsFixed(config.email_recipients)],
  ["send_whatsapp", () => false],
  ["send_template_to_contact", () => false],
  ["send_template_to_list", () => false],
  ["send_signature", () => false],
]);

/** Recipient types whose value is typed into the step. */
const FIXED_RECIPIENTS: ReadonlySet<unknown> = new Set([
  "phone_manual",
  "group_manual",
  "email_manual",
]);

/**
 * The steps after `delayStepId`, up to the next delay, that message a contact.
 * Every branch counts, since the branch taken is known only when the flow runs.
 */
export function followUpSends(
  steps: Array<FollowUpStep>,
  delayStepId: string,
): Array<FollowUpStep> {
  const sends: Array<FollowUpStep> = [];
  const seen = new Set([delayStepId]);
  let parents = new Set([delayStepId]);
  while (parents.size > 0) {
    const children = steps.filter(
      (step) =>
        !seen.has(step.id) &&
        step.step_type !== "delay" &&
        step.parent_step_id !== null &&
        parents.has(step.parent_step_id),
    );
    children.forEach((step) => seen.add(step.id));
    sends.push(...children.filter(messagesContact));
    parents = new Set(children.map((step) => step.id));
  }
  return sends;
}

/** Whether a step sends to someone other than recipients typed into it. */
function messagesContact(step: FollowUpStep): boolean {
  const sendIsFixed = SENDS.get(step.action_type ?? step.step_type);
  return sendIsFixed !== undefined && !sendIsFixed(stepConfig(step));
}

/** A step's settings ({} when it has none). */
export function stepConfig(step: FollowUpStep): StepConfig {
  const config = step.configuration;
  return config && typeof config === "object" && !Array.isArray(config)
    ? config
    : {};
}

/** Every entry of a recipient list is typed in; an empty list is not fixed. */
function listIsFixed(list: unknown): boolean {
  return (
    Array.isArray(list) &&
    list.length > 0 &&
    list.every((one) => FIXED_RECIPIENTS.has(one?.type))
  );
}

function isManualPhone(config: StepConfig): boolean {
  return config.phone_mode === "manual" && Boolean(config.manual_phone);
}

/** A Green API or gateway send: the list when it has entries, else the single recipient. */
function lineSendIsFixed(config: StepConfig): boolean {
  if (Array.isArray(config.recipients) && config.recipients.length > 0) {
    return listIsFixed(config.recipients);
  }
  if (config.phone_mode) {
    return (
      isManualPhone(config) ||
      (config.phone_mode === "group_manual" && Boolean(config.manual_group_id))
    );
  }
  return (
    (config.send_to_type === "manual_phone" && Boolean(config.manual_phone)) ||
    (config.send_to_type === "manual_group" && Boolean(config.manual_group_id))
  );
}
