import { ASSET_BUCKET, type AssetView, isHttpUrl } from "./assets.ts";
import { type Db } from "./db.ts";
import { syncBriefPage } from "./project-brief.ts";
import { asRecord } from "./record.ts";
import { WORKSHOP_MODE_KEY } from "./workshop-mode.ts";

/** Saves the project payload, keeping the asset references and workshop mode the database holds now, and syncs the brief page. */
export async function savePayload(
  supabase: Db,
  tenantId: string,
  itemId: string,
  payload: Record<string, unknown>,
) {
  // asset_references belongs to the assets trigger and workshop_mode to the toggle
  // (workshop_set_mode): keep what the database holds right now, so a save from the copy a tool
  // loaded at its start never wipes the pictures the user just marked or undoes a mode switch.
  // The workshop_keep_mode trigger enforces the mode in the same statement as well.
  const current = await supabase
    .from("marketing_work_items")
    .select("payload")
    .eq("id", itemId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const held = asRecord(current?.data?.payload);
  const next = { ...payload };
  if (Array.isArray(held.asset_references)) {
    next.asset_references = held.asset_references;
  } else {
    delete next.asset_references;
  }
  if (WORKSHOP_MODE_KEY in held) {
    next[WORKSHOP_MODE_KEY] = held[WORKSHOP_MODE_KEY];
  } else {
    delete next[WORKSHOP_MODE_KEY];
  }
  const { error } = await supabase
    .from("marketing_work_items")
    .update({ payload: next })
    .eq("id", itemId)
    .eq("tenant_id", tenantId);
  if (error) {
    throw new Error(error.message);
  }
  await syncBriefPage(
    supabase,
    tenantId,
    itemId,
    asRecord(current?.data?.payload),
    next,
  );
}

/** Loads the project in the caller's tenant after checking client access; returns the project or an error. */
export async function loadProject(
  supabase: Db,
  tenantId: string,
  itemId: string,
  assertClientAccess: (clientId: string) => Promise<void>,
) {
  const loaded = await supabase
    .from("marketing_work_items")
    .select("id, title, client_id, current_stage_id, payload")
    .eq("id", itemId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (loaded.error) {
    return { error: loaded.error.message };
  }
  if (!loaded.data) {
    return { error: "פרויקט לא נמצא" };
  }
  if (loaded.data.client_id) {
    try {
      await assertClientAccess(loaded.data.client_id);
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "אין הרשאה ללקוח הזה",
      };
    }
  }
  return {
    project: {
      id: loaded.data.id as string,
      title: (loaded.data.title as string | null) ?? "",
      client_id: (loaded.data.client_id as string | null) ?? null,
      stage_id: (loaded.data.current_stage_id as string | null) ?? null,
      payload: asRecord(loaded.data.payload),
    },
  };
}

export const publicUrlOf = (supabase: Db) => (path: string) =>
  supabase.storage.from(ASSET_BUCKET).getPublicUrl(path).data
    .publicUrl as string;

export const ASSET_COLUMNS =
  "id, asset_type, source, title, url, storage_path, text, use_as_reference, meta, created_at";

/** The project's workshop assets, oldest first. */
export async function loadAssets(
  supabase: Db,
  tenantId: string,
  itemId: string,
): Promise<Array<AssetView>> {
  const { data } = await supabase
    .from("workshop_assets")
    .select(ASSET_COLUMNS)
    .eq("item_id", itemId)
    .eq("tenant_id", tenantId)
    .order("created_at");
  return Array.isArray(data) ? (data as Array<AssetView>) : [];
}

/** Pictures passed to a tool as references also show in the assets tab, so the user sees what Carmen follows. */
export async function mirrorReferences(
  supabase: Db,
  tenantId: string,
  itemId: string,
  urls: unknown,
) {
  const wanted = (Array.isArray(urls) ? urls : [])
    .filter(isHttpUrl)
    .slice(0, 4);
  if (wanted.length === 0) {
    return;
  }
  const known = new Set(
    (await loadAssets(supabase, tenantId, itemId)).map((a) => a.url),
  );
  const rows = wanted
    .filter((url) => !known.has(url))
    .map((url) => ({
      tenant_id: tenantId,
      item_id: itemId,
      asset_type: "image",
      source: "user",
      title: "רפרנס",
      url,
      use_as_reference: true,
      meta: { from: "reference_urls" },
    }));
  if (rows.length > 0) {
    await supabase.from("workshop_assets").insert(rows);
  }
}
