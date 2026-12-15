import { supabase } from "@/integrations/supabase/client";
import type { DevTask } from "@/lib/devTasks";
import { carmenTasksKey } from "../../useCarmenTasks";

/** A dev task with its event history, as the "get" action returns it. */
export type DevTaskDetail = {
  task: DevTask | null;
  events: Array<{ id: string; event_type: string; created_at: string }>;
};

/** Development agents a new dev task can go to. */
export const DEV_AGENTS = [
  { value: "cursor", label: "Cursor" },
  { value: "claude", label: "Claude" },
];

/** Priorities a new dev task can take, with their Hebrew labels. */
export const DEV_PRIORITIES = [
  ["urgent", "דחוף"],
  ["high", "גבוה"],
  ["normal", "רגיל"],
  ["low", "נמוך"],
];

/** Returns the signed-in user's access token for dev-task-center calls. */
export async function sessionToken() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("לא מחובר");
  }
  return session.access_token;
}

/** Turns a failed call into the text its toast shows. */
export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/** Query keys a dev task change refreshes. */
export function devTaskKeys(tenantId: string | null, devTaskId: string | null) {
  return [
    carmenTasksKey(tenantId),
    ["carmen-dev-task", devTaskId],
    ["dev-tasks", tenantId],
  ];
}
