import { readWaChatScope, readWaNotifyTarget } from "../whatsapp-origin.ts";
import { directToolSchema } from "../direct-tools/request.ts";
import { z } from "npm:zod@3.25.76";

const optionalString = z.string().optional().catch(undefined);
const optionalBoolean = z.boolean().optional().catch(undefined);

/** Lead fields come from configurable forms and are rendered by name in the prompt. */
const leadDataSchema = z.record(z.unknown());

const automationContextSchema = z
  .object({
    carmen_instructions: optionalString,
  })
  .passthrough();

/** Screen sources validate their own source-specific fields in parseScreenContext. */
const contextMetadataSchema = z
  .object({
    source: optionalString,
  })
  .passthrough();

/** Numeric IDs retain the automation marker; unsupported truthy values are rejected. */
const automationId = z.preprocess(
  (value) =>
    typeof value === "number"
      ? value
        ? String(value)
        : undefined
      : value || undefined,
  z.string().optional(),
);

/**
 * The run-ai-agent request body. Known fields of the wrong JSON type read as
 * absent; other fields pass through for the readers that take the raw body.
 * Unsupported automation IDs reject the request so approval restrictions cannot disappear.
 */
export const runAgentRequestSchema = z
  .object({
    agent_id: optionalString,
    command_text: optionalString,
    temperature: z.number().optional().catch(undefined),
    automation_id: automationId,
    user_name: optionalString,
    lead_data: leadDataSchema.optional().catch(undefined),
    tenant_id: optionalString,
    user_id: z.string().nullish().catch(undefined),
    task_skills: z
      .array(z.unknown())
      .transform((skills) =>
        skills.filter((skill): skill is string => typeof skill === "string"),
      )
      .optional()
      .catch(undefined),
    task_mode: optionalString,
    conversation_history: z.array(z.unknown()).optional().catch(undefined),
    conversation_id: optionalString,
    wa_notify: z.unknown(),
    model_override: optionalString,
    pin_skills_only: optionalBoolean,
    active_skin: z.unknown(),
    carmen_automation: automationContextSchema.optional().catch(undefined),
    system_prompt_addon: optionalString,
    context_metadata: contextMetadataSchema.optional().catch(undefined),
    stream: optionalBoolean,
    surface: optionalString,
    /** agent_tasks.id when surface is `task` (run-agent-task). */
    agent_task_id: optionalString,
    brain_slug: z.unknown(),
    /** Any truthy direct_tool asks for a direct call (service-only). */
    direct_tool: z.preprocess(
      (value) => (value ? value : undefined),
      directToolSchema.optional().catch({ args: {} }),
    ),
  })
  .passthrough()
  .transform(
    (
      parsed,
    ): typeof parsed & {
      wa_notify?: ReturnType<typeof readWaNotifyTarget>;
      wa_chat_scope?: ReturnType<typeof readWaChatScope>;
    } => ({
      ...parsed,
      wa_notify: readWaNotifyTarget(parsed.wa_notify),
      wa_chat_scope: readWaChatScope(parsed.wa_notify) ?? undefined,
    }),
  );

export type RunAgentRequest = z.infer<typeof runAgentRequestSchema>;

// IDs deliberately remain unnormalized until runTenantDenied checks them (AIO-659).
const authorizationBodySchema = z
  .object({
    agent_id: z.unknown(),
    tenant_id: z.unknown(),
    direct_tool: z.unknown(),
  })
  .passthrough()
  .catch({});

/** Retains the existing JSON parse diagnostic and empty-object fallback. */
export async function readAgentRequestBody(
  req: Request,
): Promise<Record<string, unknown>> {
  try {
    return authorizationBodySchema.parse(await req.json());
  } catch {
    console.error("[AGENT] request JSON parsing failed");
    return authorizationBodySchema.parse({});
  }
}
