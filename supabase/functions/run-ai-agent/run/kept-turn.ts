import type { RunState } from "./state.ts";
import type { ToolApiEntries } from "./contracts.ts";
import type { KeptKind } from "../fast-lane/kept-kinds.ts";
import { spotifyTools } from "../tool-schemas/spotify.ts";
import { spotifyPlayerTools } from "../tool-schemas/spotify-player.ts";
import { phoneRingTools } from "../tool-schemas/phone-rings.ts";
import { isToolDisabled } from "./disabled-tool.ts";

/** The tools that finish each kind of request Carmen's own brain keeps. */
const TOOLS: Record<KeptKind, Array<string>> = {
  spotify: [...spotifyTools, ...spotifyPlayerTools].map((tool) => tool.name),
  reminder: ["create_agent_task", "list_my_agent_tasks", "cancel_agent_task"],
};

/** Tools that a kind's turn also gets when the agent has them, but can do without. */
const EXTRA_TOOLS: Partial<Record<KeptKind, Array<string>>> = {
  reminder: phoneRingTools.map((tool) => tool.name),
};

function kindTools(kind: KeptKind): Array<string> {
  return [...TOOLS[kind], ...(EXTRA_TOOLS[kind] ?? [])];
}

/** The kinds whose every tool the agent's settings leave on, so its own brain can take the turn. */
export function keptKindsOffered(
  run: Pick<RunState, "agent">,
): Array<KeptKind> {
  const allowed = run.agent.allowed_tools ?? [];
  const kinds = Object.keys(TOOLS) as Array<KeptKind>;
  return kinds.filter((kind) =>
    TOOLS[kind].every(
      (name) =>
        !isToolDisabled(run, name) &&
        (allowed.length === 0 || allowed.includes(name)),
    ),
  );
}

/**
 * The tools that the first model round of a kept turn must choose from, or null when the turn is
 * another one. Without it the model can write "it's playing" or "I'll remind you" and call no tool.
 */
export function keptFirstRoundTools(
  run: Pick<RunState, "keptTurn">,
  round: number,
  tools: ToolApiEntries,
): ToolApiEntries | null {
  if (!run.keptTurn || round !== 0) {
    return null;
  }
  const names = kindTools(run.keptTurn);
  const offered = tools.filter((t) => names.includes(t.function?.name ?? ""));
  return offered.length > 0 ? offered : null;
}

/**
 * Gives a kept turn its tools whatever its words matched: "תעצרי", "את השני" or "בשמונה" names no
 * tool. Only tools the turn may use are offered, since the router picks from the scoped pool.
 */
export function promoteKeptTools(
  run: Pick<RunState, "keptTurn">,
  picked: Set<string>,
  fullSchemaNames?: Set<string>,
): void {
  for (const name of run.keptTurn ? kindTools(run.keptTurn) : []) {
    picked.add(name);
    fullSchemaNames?.add(name);
  }
}
