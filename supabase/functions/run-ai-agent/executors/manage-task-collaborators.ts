import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ManageTaskCollaboratorsArgs } from "./task-mutations.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { fireTaskPeerNotification } from "../../_shared/notify-task-peers.ts";
import { assertLinkedRecordInTenants } from "./task-linked-ids.ts";

/** Preserves the existing manage_task_collaborators executor and side-effect order. */
export async function executeManageTaskCollaborators(
  args: ManageTaskCollaboratorsArgs,
  context: ToolExecutionContext,
) {
  const input = manageTaskCollaboratorsInputSchema.parse(args);

  const { supabase, actorUserId, accessibleTenantIds, SUPABASE_URL } = context;

  if (input.action === "add") {
    const { data: taskRow, error: taskErr } = await supabase
      .from("tasks")
      .select("tenant_id")
      .eq("id", input.task_id)
      .in("tenant_id", accessibleTenantIds)
      .maybeSingle();
    if (taskErr) {
      throw taskErr;
    }
    if (!taskRow?.tenant_id) {
      throw new Error("משימה לא נמצאה");
    }
    await assertLinkedRecordInTenants(
      supabase,
      "campaigners",
      input.campaigner_id,
      [taskRow.tenant_id],
      "Campaigner",
    );
    const { data, error } = await supabase
      .from("task_collaborators")
      .insert({
        task_id: input.task_id,
        campaigner_id: input.campaigner_id,
        tenant_id: taskRow.tenant_id,
      })
      .select("id")
      .single();
    if (error) {
      throw error;
    }
    void fireTaskPeerNotification({
      supabaseUrl: SUPABASE_URL,
      serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") as string,
      triggerType: "task_collaborator_added",
      data: {
        task_id: input.task_id,
        notify_campaigner_id: input.campaigner_id,
        user_id: actorUserId,
      },
    });
    return { success: true, action: "added", collaborator_id: data.id };
  } else {
    const { error } = await supabase
      .from("task_collaborators")
      .delete()
      .eq("task_id", input.task_id)
      .eq("campaigner_id", input.campaigner_id)
      .in("tenant_id", accessibleTenantIds);
    if (error) {
      throw error;
    }
    return { success: true, action: "removed" };
  }
}

/** Fields consumed by manageTaskCollaborators; parse once before executing the tool. */
const manageTaskCollaboratorsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "task_id is required" }),
    ),
    campaigner_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "campaigner_id is required" }),
    ),
    action: optionalToolTextSchema,
  }),
);
