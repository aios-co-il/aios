import { type Db } from "../db.ts";
import { lookOf } from "../look.ts";
import { RUNNING_WINDOW_MS } from "../scene-helpers.ts";

/**
 * What to picture: the call's prompt, else the project's last one, else its title and style
 * bible; at most 2,000 characters.
 */
export function creativePrompt(
  args: Record<string, unknown>,
  project: { title: string; payload: Record<string, unknown> },
) {
  return (
    String(args.prompt ?? "").trim() ||
    (typeof project.payload.workshop_last_prompt === "string"
      ? project.payload.workshop_last_prompt.trim()
      : "") ||
    [project.title, lookOf(project.payload).bible]
      .filter(Boolean)
      .join(". ")
      .trim()
  ).slice(0, 2000);
}

/** Whether pictures of this project are still being made (a recent pending placeholder). */
export async function creativeRunning(
  supabase: Db,
  tenantId: string,
  itemId: string,
) {
  const running = await supabase
    .from("workshop_artifacts")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("item_id", itemId)
    .eq("status", "pending")
    .eq("kind", "image")
    .eq("meta->>placeholder", "true")
    .gte("created_at", new Date(Date.now() - RUNNING_WINDOW_MS).toISOString());
  return Array.isArray(running.data) && running.data.length > 0;
}
