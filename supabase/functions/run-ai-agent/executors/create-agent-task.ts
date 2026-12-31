import { z } from "npm:zod@3.25.76";
import {
  optionalToolNumberSchema,
  optionalToolTextSchema,
  toolInputObjectSchema,
  toolStringListSchema,
} from "../tool-input-schemas.ts";
import type { TablesInsert } from "../../_shared/database.types.ts";
import { recurringScheduleFor } from "./recurring-schedule.ts";
import { reminderKind } from "./reminder-kind.ts";
import type { CreateAgentTaskArgs } from "./task-creation.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertLinkedRecordInTenants } from "./task-linked-ids.ts";
import { reminderDestination } from "./reminder-destination.ts";
import { insertAgentTaskOnce } from "./agent-task-dedupe.ts";
import {
  type CreateAgentTaskResult,
  createAgentTaskResult,
} from "./create-agent-task-result.ts";

/** Fields consumed by createAgentTask; parse once before executing the tool. */
const createAgentTaskInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_skills: toolStringListSchema,
    title: optionalToolTextSchema.pipe(
      z.string({ required_error: "title is required" }),
    ),
    description: optionalToolTextSchema,
    agent_id: optionalToolTextSchema,
    priority: optionalToolNumberSchema,
    schedule_type: z
      .enum(["once", "daily", "weekly"])
      .optional()
      .catch(undefined),
    scheduled_at: optionalToolTextSchema,
    cron_expression: optionalToolTextSchema,
  }),
);

/** Preserves the existing create_agent_task executor and side-effect order. */
export async function executeCreateAgentTask(
  args: CreateAgentTaskArgs,
  context: ToolExecutionContext,
): Promise<CreateAgentTaskResult | { error: string }> {
  const input = createAgentTaskInputSchema.parse(args);

  const {
    waNotify,
    supabase,
    tenantId,
    accessibleTenantIds,
    agentId,
    callerPhone,
    actorUserId,
  } = context;

  // Create task in agent_tasks table (for Carmen herself)
  // If this looks like a reminder and we know the caller's WhatsApp phone,
  // inject explicit reminder-delivery instructions so when the dispatcher
  // fires the task, the agent knows where to send the reminder.
  const skillsArr = input.task_skills ?? [];
  const titleStr = input.title;
  const descStr = input.description ?? "";
  // A brief with a condition or a record id is work for the agent, not text to send as is.
  const kind = reminderKind(titleStr, descStr, skillsArr);
  const looksLikeReminder = kind === "plain";
  const { buildCampaignShutdownJobFromBrief } =
    await import("../../_shared/client-campaign-shutdown.ts");
  const shutdownJob = buildCampaignShutdownJobFromBrief(titleStr, descStr);
  const reminderText = descStr || titleStr;
  let finalDescription = descStr || null;
  if (looksLikeReminder && callerPhone) {
    const instruction = `\n\n[הוראת ביצוע אוטומטית לזמן ההפעלה]\nכשמשימה זו רצה, חובה לשלוח עכשיו הודעת WhatsApp תזכורת לטלפון ${callerPhone} עם הטקסט בעברית, בקצרה ובחום:\n"${reminderText}"\nהשתמשי בכלי send_whatsapp_via_gateway (אם יש integrationId זמין) או send_message (אם phone=${callerPhone} שייך ל-lead/client). אם אף כלי לא זמין — השתמשי בכל כלי WhatsApp אחר שיש לך. אסור לסיים את המשימה בלי לשלוח בפועל. אל תיצרי משימת agent חדשה.`;
    finalDescription = (descStr ? descStr : titleStr) + instruction;
  }
  const now = new Date();
  const recurring = recurringScheduleFor(input, now);
  const destination = await reminderDestination(context, kind, {
    ...input,
    recurring,
    text: reminderText,
    now,
  });
  if ("refusal" in destination) {
    return { error: destination.refusal };
  }
  const { notify, phone: ownPhone, note } = destination;
  let resolvedAgentId = agentId;
  if (!resolvedAgentId && input.agent_id) {
    await assertLinkedRecordInTenants(
      supabase,
      "ai_agents",
      input.agent_id,
      accessibleTenantIds,
      "Agent",
    );
    resolvedAgentId = input.agent_id;
  }
  if (resolvedAgentId == null) {
    throw new Error("agent_tasks.agent_id is required");
  }

  const taskData: TablesInsert<"agent_tasks"> = {
    agent_id: resolvedAgentId,
    tenant_id: tenantId,
    title: input.title,
    description: finalDescription,
    priority: input.priority ?? 5,
    status: "pending",
    // A daily or weekly task is stored as a cron schedule in Israel time, so
    // the dispatcher runs it at its own hour.
    schedule_type: recurring ? "recurring" : input.schedule_type || "once",
    scheduled_at: input.scheduled_at || null,
    cron_expression:
      recurring?.cron_expression ?? (input.cron_expression || null),
    ...(recurring && {
      timezone: recurring.timezone,
      next_run: recurring.next_run,
    }),
    task_skills: input.task_skills ? JSON.stringify(input.task_skills) : null,
    task_mode: "agent",
    enabled: true,
    created_by: actorUserId,
    // WhatsApp reminders must retain the exact originating destination.
    // run-agent-task consumes this metadata deterministically at execution
    // time, so a group reminder is sent back to the group rather than
    // asking the model to infer a recipient (or create another reminder).
    result: (() => {
      if (looksLikeReminder && notify) {
        return {
          notify,
          reminder_delivery: { message: reminderText },
        };
      }
      if (shutdownJob) {
        return {
          campaign_shutdown_job: {
            ...shutdownJob,
            scope: shutdownJob.scope ?? { mode: "all_client_campaigns" },
            notify_david: shutdownJob.notify_david !== false,
          },
        };
      }
      return null;
    })(),
  };
  const { row, deduped } = await insertAgentTaskOnce(
    supabase,
    { ...taskData, agent_id: resolvedAgentId },
    context,
  );
  return createAgentTaskResult(
    row,
    looksLikeReminder
      ? (callerPhone ?? waNotify?.phone_number ?? ownPhone ?? null)
      : null,
    deduped,
    note,
  );
}
