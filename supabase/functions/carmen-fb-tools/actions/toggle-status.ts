import type { FbActionCtx, FbActionResult } from "./context.ts";
import { err } from "../http.ts";
import { fbPost } from "../graph.ts";

export async function toggleStatus(ctx: FbActionCtx): Promise<FbActionResult> {
  const { body, token, action } = ctx;
  const { entity_id } = body;
  if (!entity_id) {
    return err("entity_id required");
  }
  const status = action === "pause" ? "PAUSED" : "ACTIVE";
  const r = await fbPost(entity_id, { status }, token);
  if (!r.ok) {
    return err("fb_api_error", 400, { fb_error: r.json?.error });
  }
  return { entity_id, status };
}
