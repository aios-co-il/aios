import type { RunState } from "./state.ts";
import { searchToolsFromIndex } from "../../_shared/carmen-token-optimizer.ts";

/** Answers search_agent_tools from the caller's scoped pool and offers the matches next round. */
export async function discoverAgentTools(
  run: RunState,
  toolArgs: Record<string, unknown>,
) {
  const discovered = (
    await searchToolsFromIndex(
      run.supabase,
      String(toolArgs.query || run.command_text || ""),
      run.toolPoolBeforeRouting,
      run.resolvedTenantId,
      typeof toolArgs.limit === "number" ? toolArgs.limit : 12,
    )
  ).filter((tool) => run.workshopToolAllowed(tool.name));
  run.expandAgentTools(discovered);
  return {
    success: true,
    count: discovered.length,
    tools: discovered.map((t) => ({
      name: t.name,
      description: (t.description || "").slice(0, 160),
    })),
    message:
      discovered.length > 0
        ? "הכלים זמינים מסבב הבא — המשיכי לבצע."
        : "לא נמצאו כלים תואמים — נסי ניסוח אחר.",
  };
}
