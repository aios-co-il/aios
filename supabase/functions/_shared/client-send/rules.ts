// What an automatic send to a client, a client's contact or a client's group
// must show, per send kind (AIO-261). A person's send, and any send to a
// lead, staff or an unknown address, never reaches these rules
// (authorize.ts). A kind added to SEND_KINDS needs its rule here.
import type { SendKind } from "../client-card/send-kind.ts";
import type { Database } from "../database.types.ts";
import type { ClientSendRefusal, SendChannel, SendRecipient } from "./types.ts";

export type ClientAutoSendKind =
  Database["public"]["Enums"]["client_auto_send_kind"];

export type ClientAutoSendTarget =
  Database["public"]["Enums"]["client_auto_send_target"];

type AutomationTrigger = Database["public"]["Enums"]["automation_trigger"];

/**
 * `never`: refused whatever it carries. `sender_staff`: refused unless the
 * address is also the sending tenant's own staff (types.ts senderStaff).
 * `report_schedule`, `broadcast_sending` and `automation`: the send_ref must
 * prove what asked for it (proofs.ts). `carmen_request`: someone Carmen
 * may answer there asked her in that same chat moments ago (carmen-proof.ts).
 * `opt_in`: the client card's switch for that kind and target.
 * `queue_approval`: an approved send_message row of agent_approval_queue.
 * `send_as_log`: the claude_send_as_log row of a send in a person's own name
 * that is going out now (send-as-proof.ts).
 */
export type ClientRule =
  | { proof: "never"; refusal: ClientSendRefusal }
  | { proof: "sender_staff"; refusal: ClientSendRefusal }
  | { proof: "report_schedule" }
  | { proof: "broadcast_sending" }
  | { proof: "automation" }
  | { proof: "carmen_request"; refusal: ClientSendRefusal }
  | { proof: "queue_approval" }
  | { proof: "send_as_log" }
  | { proof: "opt_in"; kind: ClientAutoSendKind };

export const CLIENT_RULES: Record<SendKind, ClientRule> = {
  chat: { proof: "never", refusal: "person_only_kind" },
  dashboard_share: { proof: "never", refusal: "person_only_kind" },
  meeting_summary: { proof: "never", refusal: "person_only_kind" },
  // A client of a related tenant who works for the sender still gets the
  // sender's own staff alerts.
  staff_alert: { proof: "sender_staff", refusal: "staff_only" },
  report: { proof: "report_schedule" },
  broadcast: { proof: "broadcast_sending" },
  automation: { proof: "automation" },
  // A client sees Carmen only when staff, or in a group that answers clients
  // that group's client, asked her in that chat (AIO-349).
  // An approved send from the queue is AIO-350.
  carmen: { proof: "carmen_request", refusal: "carmen_unverified" },
  // A send in a person's name (claude-send-as) that he approved in the
  // queue for this group moments ago (approval-proof.ts).
  approved_send: { proof: "queue_approval" },
  // A send in the line owner's own name that he asked his agent for
  // (claude_send_as, service role only, rate-limited and logged): David's
  // decision of 13.12, the agent sends when he asks, without the queue.
  owner_send: { proof: "send_as_log" },
};

/** The rule of a service-role send that names no kind. */
export const UNCLASSIFIED_RULE: ClientRule = {
  proof: "never",
  refusal: "unclassified_service_send",
};

/**
 * Refusals that are logged (enforced = false) and let through until the
 * named issue lands; every other refusal blocks the send. The scan test
 * (call-sites.test.ts) ties unclassified_service_send to its callers.
 */
export const OBSERVED_REFUSALS: Readonly<
  Partial<Record<ClientSendRefusal, string>>
> = {
  unclassified_service_send:
    "AIO-248 and AIO-267 stamp the remaining service-role callers",
  automation_without_ref: "AIO-267 passes the automation id as send_ref",
  automation_broadcast_unverified:
    "AIO-267 enforces the automation rule on its template streams",
  unresolvable_address:
    "AIO-261(b) decides whether an address nothing can match fails closed",
};

/** Whether a refusal is only logged for now. */
export function isObservedRefusal(reason: ClientSendRefusal): boolean {
  return Object.hasOwn(OBSERVED_REFUSALS, reason);
}

/**
 * Whether the guard's client rules apply to this recipient. The sending
 * tenant's own staff never meet them, even when their phone or email is also
 * on a client card of another tenant: staff get every send staff get, such
 * as a reminder Carmen sends them.
 */
export function isClientSide(recipient: SendRecipient): boolean {
  if (recipient.senderStaff) {
    return false;
  }
  return (
    recipient.kind === "client" ||
    recipient.kind === "client_contact" ||
    recipient.kind === "client_group"
  );
}

const LEAD_ALERT_TRIGGERS: ReadonlyArray<AutomationTrigger> = [
  "lead_created",
  "lead_status_changed",
  "inbound_webhook_lead",
];

const CAMPAIGN_ALERT_TRIGGERS: ReadonlyArray<AutomationTrigger> = [
  "ad_account_blocked",
  "ad_account_billing_issue",
  "account_stopped_spending",
  "integration_disconnected",
];

/**
 * The card switch an automation's trigger falls under. A flow's trigger step
 * stores its trigger as plain text, so this takes any string.
 */
export function optInKindForAutomation(trigger: string): ClientAutoSendKind {
  if (LEAD_ALERT_TRIGGERS.some((known) => known === trigger)) {
    return "lead_alert";
  }
  if (CAMPAIGN_ALERT_TRIGGERS.some((known) => known === trigger)) {
    return "campaign_alert";
  }
  return "automation";
}

/**
 * The card switch target a recipient falls under. Telegram has no switch,
 * so an automatic send there needs a rule that does not ask the card.
 */
export function optInTarget(
  channel: SendChannel,
  recipient: SendRecipient,
): ClientAutoSendTarget | null {
  if (channel === "email") {
    return "email";
  }
  if (channel === "whatsapp") {
    return recipient.kind === "client_group"
      ? "whatsapp_group"
      : "whatsapp_direct";
  }
  return null;
}
