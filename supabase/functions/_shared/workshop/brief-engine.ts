import { PROVIDER_LABEL } from "./capabilities.ts";
import { type WorkshopDeps } from "./gate.ts";
import { normalizeEngine } from "./image-engine-name.ts";
import { type ImageProvider } from "./image-providers.ts";

/**
 * The picture engine for the briefing: the one the call names (it must be known and connected),
 * else the stored one when it is still connected. Returns a gate with the error otherwise.
 */
export async function chooseEngine(
  deps: WorkshopDeps,
  args: Record<string, unknown>,
  storedEngine: string | null,
): Promise<
  | { gate: Record<string, unknown> }
  | {
      connected: Array<ImageProvider> | null;
      asked: ImageProvider | null;
      chosen: ImageProvider | null;
    }
> {
  const connected = deps.imageEngines ? await deps.imageEngines() : null;
  const rawEngine =
    typeof args.engine === "string" && args.engine.trim() ? args.engine : null;
  const asked = rawEngine ? normalizeEngine(rawEngine) : null;
  if (rawEngine && !asked) {
    return {
      gate: {
        error: `לא מכירה את המנוע "${rawEngine}". האפשרויות: google, elevenlabs, higgsfield, openai.`,
      },
    };
  }
  if (asked && connected && !connected.includes(asked)) {
    return {
      gate: {
        error: `אין מפתח ל-${PROVIDER_LABEL[asked]} בהגדרות מודלי AI. המחוברים: ${connected.join(", ") || "אין"}.`,
      },
    };
  }
  const chosen = (asked ??
    (storedEngine && connected?.includes(storedEngine as ImageProvider)
      ? storedEngine
      : null)) as ImageProvider | null;
  return { connected, asked, chosen };
}
