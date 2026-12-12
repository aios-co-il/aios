import { sendClientFollowUpFromTenantCarmen } from "../notifications/client-follow-up.ts";
import { sendTaskNotificationFromTenantCarmen } from "../notifications/task/send-task-notification.ts";
import {
  CLIENT_FOLLOW_UP_NOTIFICATION_TYPES,
  TASK_NOTIFICATION_TYPES,
} from "../notification-types.ts";
import { holdOnShabbat } from "../shabbat-hold-response.ts";
import { corsHeaders, jsonResponse } from "./http.ts";

/**
 * Task and client follow-up notifications go out from the tenant's Carmen;
 * the answer when one of them handled the request, else null to run
 * automations. A task notification waits out Shabbat.
 */
export async function routeNotification(
  supabase: any,
  requestBody: any,
  req: Request,
): Promise<Response | null> {
  if (TASK_NOTIFICATION_TYPES.has(requestBody.trigger_type)) {
    const held = await holdOnShabbat(supabase, requestBody, req, corsHeaders);
    if (held) {
      return held;
    }
    const taskNotification = await sendTaskNotificationFromTenantCarmen(
      supabase,
      requestBody,
    );
    if (taskNotification.handled) {
      return jsonResponse(taskNotification, taskNotification.sent ? 200 : 202);
    }
  }

  if (CLIENT_FOLLOW_UP_NOTIFICATION_TYPES.has(requestBody.trigger_type)) {
    const clientFollowUp = await sendClientFollowUpFromTenantCarmen(
      supabase,
      requestBody,
    );
    if (clientFollowUp.handled) {
      return jsonResponse(clientFollowUp, clientFollowUp.sent ? 200 : 202);
    }
  }
  return null;
}
