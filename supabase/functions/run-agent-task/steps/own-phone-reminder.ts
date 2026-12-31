import {
  isOwnReminder,
  OWN_PHONE,
} from "../../_shared/claude-byo/reminder-proof.ts";
import { memberOwnPhone } from "../../_shared/staff-alert/member-phone.ts";
import { sendStaffAlert } from "../../_shared/staff-alert/send.ts";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "../config.ts";
import { respond, type TaskNotify, type TaskRun } from "../task-run.ts";
import { markReminderDelivered } from "./reminder.ts";
import { giveUp, retryOrGiveUp } from "./reminder-retry.ts";

/**
 * A reminder a member typed in the AIOS chat: it goes from the org's Carmen line to the phone the
 * org has for that member now, and only while the stored task carries AIOS's proof of person and
 * text (reminder-proof.ts).
 */
export async function deliverOwnPhoneReminder(
  run: TaskRun,
  message: string,
  notify: TaskNotify,
): Promise<Response> {
  const { tenant_id: tenantId, created_by: userId } = run.task;
  if (
    !userId ||
    !message ||
    !(await isOwnReminder(
      { tenantId, userId, chatId: OWN_PHONE, message },
      notify.proof,
    ))
  ) {
    return await giveUp(
      run,
      "the stored reminder was changed after it was saved",
    );
  }
  let phone: string | null;
  try {
    phone = await memberOwnPhone(run.supabase, tenantId, userId);
  } catch (error) {
    return await retryOrGiveUp(
      run,
      `phone lookup failed: ${(error as Error).message}`,
    );
  }
  if (!phone) {
    return await giveUp(run, "the org has no phone for the person");
  }

  const outcome = await sendStaffAlert({
    supabase: run.supabase,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
    tenantId,
    phone,
    message: message.slice(0, 1500),
    requesterUserId: userId,
  });
  // delivery_unknown may have arrived, so it is never sent again.
  const unknown = outcome.status === "delivery_unknown";
  if (!outcome.sent && !unknown) {
    const reason = `reminder not sent: ${outcome.status} ${outcome.error ?? ""}`;
    return outcome.status === "failed"
      ? await retryOrGiveUp(run, reason)
      : await giveUp(run, reason);
  }
  await markReminderDelivered(
    run,
    message,
    unknown ? { delivery_unknown: true } : {},
  );
  return respond({ success: true, delivered: true, destination: OWN_PHONE });
}
