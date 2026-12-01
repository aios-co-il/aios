import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  jsonPayloadSchema,
} from "../tool-input-schemas.ts";
import type { Json } from "../../_shared/database.types.ts";

import type { ToolExecutionContext } from "../tool-context.ts";
import { stripServerOnlyPayloadKeys } from "../../_shared/workshop/blocked-tools.ts";

type UpdateMarketingWorkItemArgs = {
  item_id: string;
  title?: string;
  status?: "draft" | "in_progress" | "review" | "approved" | "archived";
  payload_patch?: Json;
};

/** Preserves the existing update_marketing_work_item executor and side-effect order. */
export async function executeUpdateMarketingWorkItem(
  args: UpdateMarketingWorkItemArgs,
  context: ToolExecutionContext,
) {
  const input = updateMarketingWorkItemInputSchema.parse(args);

  const { supabase, tenantId } = context;

  // The workshop's budget and project state are written only by its own server code.
  let droppedKeys: Array<string> = [];
  let payloadPatch: Json | undefined;
  const patch = input.payload_patch;
  if (patch) {
    const safe = stripServerOnlyPayloadKeys(patch);
    droppedKeys = safe.dropped;
    payloadPatch = workshopPayloadPatchSchema.parse(safe.patch);
  }
  // Merges the patch in SQL (payload || patch), so a concurrent workshop write survives.
  const { data: rows, error } = await supabase.rpc(
    "patch_marketing_work_item",
    {
      p_item_id: input.item_id,
      p_tenant_id: tenantId,
      p_title: input.title ?? undefined,
      p_status: input.status ?? undefined,
      p_payload_patch: payloadPatch ?? undefined,
    },
  );
  if (error) {
    throw error;
  }
  const updated = Array.isArray(rows) ? rows[0] : rows;
  if (!updated) {
    return { error: "עבודה לא נמצאה" };
  }
  if (droppedKeys.length === 0) {
    return { success: true, item: updated };
  }
  return {
    success: true,
    item: updated,
    ignored_payload_keys: droppedKeys,
    message: `לא עודכנו: ${droppedKeys.join(", ")}. את התקציב ואת מצב הפרויקט של הסדנה כותבת רק הסדנה עצמה.`,
  };
}

/** Fields consumed by updateMarketingWorkItem; parse once before executing the tool. */
const updateMarketingWorkItemInputSchema = toolInputObjectSchema.pipe(
  z.object({
    payload_patch: z.record(jsonPayloadSchema).optional().catch(undefined),
    item_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "item_id is required" }),
    ),
    title: optionalToolTextSchema,
    status: optionalToolTextSchema,
  }),
);

const workshopPayloadPatchSchema = z
  .record(jsonPayloadSchema)
  .optional()
  .catch(undefined);
