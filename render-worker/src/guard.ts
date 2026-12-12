// Run input is written by tenant members (marketing_runs allows their inserts), so the
// worker never trusts a path or URL from it: storage paths must stay inside the run's
// tenant folder, and remote files may only come from known media hosts (media-source.ts).
import { rowsOf } from "./jobs/rows.ts";
import type { RunItem, VideoRun, WorkItemRow } from "./jobs/types.ts";
import type { SupabaseRest } from "./supabaseRest.ts";

/** A storage object path inside the run's tenant folder; rejects . / .. segments. */
export function assertTenantPath(tenantId: string, path: unknown) {
  const value = String(path ?? "");
  const segments = value.split("/");
  if (
    !tenantId ||
    segments[0] !== String(tenantId) ||
    segments.some(
      (segment) => !segment || segment === "." || segment === "..",
    ) ||
    /[\\\0]/.test(value)
  ) {
    throw new Error(
      `storage path outside the tenant folder: ${value.slice(0, 120)}`,
    );
  }
  return value;
}

/** A storage path component that came from data (client id, scene id): no slashes or dots. */
export function safeSegment(value: unknown, fallback = "general") {
  const text = String(value ?? "").trim();
  return /^[A-Za-z0-9_-]{1,80}$/.test(text) ? text : fallback;
}

/**
 * The run's work item, checked against the run's tenant. Every job derives its storage
 * folder (client id) from here instead of from run.input.
 */
export async function loadRunItem(
  db: Pick<SupabaseRest, "select">,
  run: RunRef,
): Promise<RunItem> {
  const [item] = rowsOf<WorkItemRow>(
    await db.select(
      "marketing_work_items",
      `id=eq.${encodeURIComponent(String(run.item_id))}&tenant_id=eq.${encodeURIComponent(run.tenant_id)}&select=id,tenant_id,client_id`,
    ),
  );
  if (!item) {
    throw new Error("run item is not in the run's tenant (is required)");
  }
  return {
    ...item,
    folder: `${run.tenant_id}/${safeSegment(item.client_id)}/${item.id}`,
  };
}

/** The run's scene, checked against the run's item and tenant. */
export async function loadRunScene<Scene>(
  db: Pick<SupabaseRest, "select">,
  run: RunRef & Pick<VideoRun, "scene_id">,
  columns: string,
): Promise<Scene> {
  const [scene] = rowsOf<Scene>(
    await db.select(
      "marketing_video_scenes",
      `id=eq.${encodeURIComponent(String(run.scene_id))}&item_id=eq.${encodeURIComponent(String(run.item_id))}&tenant_id=eq.${encodeURIComponent(run.tenant_id)}&select=${columns}`,
    ),
  );
  if (!scene) {
    throw new Error("run scene is not in the run's item (is required)");
  }
  return scene;
}

/** Marks an error as final: a paid result exists or input is invalid, so a retry would pay again. */
export const finalError = (message: string) =>
  Object.assign(new Error(message), { final: true });

/**
 * Whether `error` carries `flag`: finalError's `final` (a retry would pay again), a provider
 * job's `submitted` (the provider holds a job, so the run must not switch engines) or
 * `modelUnavailable` (the provider no longer serves the model, before any job was accepted).
 */
export function flagged(
  error: unknown,
  flag: "final" | "submitted" | "modelUnavailable",
): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    Boolean(Reflect.get(error, flag))
  );
}

/** The run columns that place a job's rows: its tenant and work item. */
type RunRef = Pick<VideoRun, "tenant_id" | "item_id">;
