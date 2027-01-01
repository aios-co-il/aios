import { loadMemoryReader } from "../../_shared/carmen/memory-gate.ts";
import type { RunState } from "./state.ts";

/**
 * Starts working out which memories this turn may use, once its caller is known.
 * Not awaited: it runs beside the next stages, and the first read waits for it.
 */
export async function openRunMemory(run: RunState): Promise<void> {
  run.memoryReader = loadMemoryReader(run.supabase, {
    tenantId: run.resolvedTenantId,
    userId: run.callerUserId,
    chat: run.wa_notify,
    unidentified: callerIsUnidentified(run),
    automated: run.automationRun && !run.callerPhone,
  });
}

/**
 * The person a memory of this turn is stored under, or null when the caller's
 * phone matched nobody: the run then acts as the line's owner, who did not say it.
 */
export function memoryOwnerId(run: RunState): string | null {
  return callerIsUnidentified(run) ? null : run.callerUserId;
}

function callerIsUnidentified(run: RunState): boolean {
  return !!run.callerPhone && !run.callerCampaignerId && !run.callerStaffUserId;
}
