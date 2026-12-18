import type { DbClient } from "../supabase-clients.ts";
import { type DirectorProject, rowsOf } from "./project.ts";

const ASPECTS = new Set(["9:16", "16:9", "1:1", "4:5"]);

/** render_video_film: queues a free compose of the project's current clips. */
export async function queueFilm(
  supabase: DbClient,
  project: DirectorProject,
  args: Record<string, unknown>,
) {
  const requested = String(args.aspect ?? "");
  const aspect = ASPECTS.has(requested) ? requested : "9:16";
  // The project's own stage; a stage id from the conversation is not trusted.
  const queued = await supabase.rpc("queue_video_render", {
    p_item_id: project.id,
    p_aspect: aspect,
    p_stage_id: project.current_stage_id,
  });

  if (queued.error) {
    if (queued.error.message.includes("no approved clips")) {
      return { error: "אין לסצנות קליפים להרכבה" };
    }

    return { error: queued.error.message };
  }

  const runs = rowsOf(queued.data) as Array<{ id?: string }>;

  if (runs.length === 0) {
    return { queued: false, message: "סרט כבר בהרכבה", cost_usd: 0 };
  }

  return {
    queued: true,
    run_id: runs[0]?.id ?? null,
    cost_usd: 0,
    provider: "compose",
  };
}
