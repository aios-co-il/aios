import type { RunState } from "./state.ts";
import { spotifyTools } from "../tool-schemas/spotify.ts";
import { spotifyPlayerTools } from "../tool-schemas/spotify-player.ts";
import { isToolDisabled } from "./disabled-tool.ts";

const NAMES = [...spotifyTools, ...spotifyPlayerTools].map((tool) => tool.name);

/** Whether the agent's settings leave every Spotify tool on, so its own brain can take the turn. */
export function spotifyOffered(run: Pick<RunState, "agent">): boolean {
  const allowed = run.agent.allowed_tools ?? [];
  return NAMES.every(
    (name) =>
      !isToolDisabled(run, name) &&
      (allowed.length === 0 || allowed.includes(name)),
  );
}

/**
 * Gives a Spotify turn its tools whatever its words matched: "תעצרי" or "את השני" names no tool.
 * Only tools the turn may use are offered, since the router picks from the scoped pool.
 */
export function promoteSpotifyTools(
  run: Pick<RunState, "spotifyTurn">,
  picked: Set<string>,
  fullSchemaNames?: Set<string>,
): void {
  if (!run.spotifyTurn) {
    return;
  }
  for (const name of NAMES) {
    picked.add(name);
    fullSchemaNames?.add(name);
  }
}
