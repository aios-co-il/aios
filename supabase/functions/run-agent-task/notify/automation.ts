import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { findCarmenSessionAutomation } from "../../_shared/carmen.ts";
import type { TaskNotify } from "../task-run.ts";

/** The notify target's own automation, else the Carmen automation serving that chat. */
export async function resolveNotifyAutomation(
  supabase: SupabaseClient,
  notify: TaskNotify,
  tenantId: string,
): Promise<string | null> {
  if (notify.automation_id) {
    return notify.automation_id;
  }
  const auto = await findCarmenSessionAutomation(supabase, tenantId, null, {
    isGroup: !!notify.is_group,
    chatId: notify.chat_id,
    phoneNumber: notify.phone_number,
  });
  return auto?.id || null;
}
