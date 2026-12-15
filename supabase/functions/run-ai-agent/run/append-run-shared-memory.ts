import type { RunState } from "./state.ts";
import {
  loadSharedMemory,
  sharedMemoryPromptSection,
} from "../../_shared/carmen/shared-memory.ts";

/**
 * Gives Carmen the memory the caller's Claude projects shared with her (aios#1710). Only on a
 * turn that may reach those projects, which routeRunToProject already decided: the owner's own
 * app chat or private WhatsApp chat, never a group, another user or an automation.
 */
export async function appendRunSharedMemory(
  run: RunState,
): Promise<Response | string | void> {
  if (!run.projectRoutes?.length || !run.callerUserId) {
    return;
  }

  const items = await loadSharedMemory(
    run.supabase,
    run.resolvedTenantId,
    run.callerUserId,
  );
  const section = sharedMemoryPromptSection(items);
  if (section) {
    run.systemPrompt += `\n\n${section}`;
  }
}
