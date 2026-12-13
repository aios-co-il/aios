// The report_schedule rule: a scheduled report send names its schedule.
import type { DbClient } from "../supabase-clients.ts";
import { reportScheduleClient } from "./proofs.ts";
import type {
  ClientSendRefusal,
  ClientSendRequest,
  SendRecipient,
} from "./types.ts";

/**
 * The schedule in send_ref is enabled here and reports on this recipient,
 * or the recipient is the sending tenant's own staff, who may get a report
 * on any of its clients.
 */
export async function reportRefusal(
  db: Pick<DbClient, "rpc" | "from">,
  request: ClientSendRequest,
  recipient: SendRecipient,
): Promise<ClientSendRefusal | null> {
  if (!request.sendRef) {
    return "proof_missing";
  }
  const clientId = await reportScheduleClient(db, {
    tenantId: request.tenantId,
    scheduleId: request.sendRef,
  });
  if (!clientId) {
    return "proof_invalid";
  }
  return recipient.clientIds.includes(clientId) || recipient.senderStaff
    ? null
    : "subject_mismatch";
}
