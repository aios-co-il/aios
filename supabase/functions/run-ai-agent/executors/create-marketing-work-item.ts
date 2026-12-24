import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessClient } from "../../_shared/auth-helpers.ts";
import { createMarketingWorkItem } from "../../_shared/marketing-work-item.ts";

type CreateMarketingWorkItemArgs = {
  client_id: string;
  title: string;
  brief: string;
  department?: "copy" | "creative" | "seo";
  content_type?: string;
  channel?: string;
  instructions?: string;
};

/** Preserves the existing create_marketing_work_item executor and side-effect order. */
export async function executeCreateMarketingWorkItem(
  args: CreateMarketingWorkItemArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId, userId, callerScope } = context;

  const client_id = args.client_id;
  const title = String(args.title || "").trim();
  const brief = String(args.brief || "").trim();
  if (!client_id || !title || !brief) {
    return { error: "client_id, title ו-brief נדרשים" };
  }
  await assertCallerCanAccessClient(supabase, client_id, callerScope);
  const created = await createMarketingWorkItem(supabase, {
    tenantId,
    clientId: client_id,
    title,
    brief,
    // The model may send any text: anything but a known department means copy.
    department: ["copy", "creative", "seo"].includes(args.department as string)
      ? args.department
      : "copy",
    content_type: args.content_type,
    channel: args.channel,
    instructions: args.instructions,
    intakeSource: "carmen",
    createdBy: userId !== "system" ? userId : null,
  });
  if ("error" in created) {
    return created;
  }
  return { success: true, ...created };
}
