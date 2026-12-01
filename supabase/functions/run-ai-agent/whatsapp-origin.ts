import { z } from "npm:zod@3.25.76";
import {
  normalizeCarmenChatId,
  isGroupChatId,
} from "../_shared/carmen-session-identity.ts";
import type { SpawnSubagentParams } from "../_shared/subagent.ts";

/** Originating WhatsApp chat, forwarded to reminders and subagents. */
export type WaNotifyTarget = NonNullable<SpawnSubagentParams["notify"]>;

const waNotifyTargetSchema: z.ZodType<WaNotifyTarget, z.ZodTypeDef, unknown> = z
  .object({
    surface: z.literal("whatsapp"),
    tenant_id: z.string(),
    automation_id: z.string().nullable().default(null),
    // Lines without an owner (tenant_integrations.user_id is null) still deliver.
    connection_user_id: z.string().nullable().default(null),
    chat_id: z.string(),
    phone_number: z.string().nullable().default(null),
    is_group: z.boolean(),
  })
  .passthrough();

/** Accepts a complete WhatsApp delivery target; malformed targets are dropped. */
export function readWaNotifyTarget(
  value: unknown,
): WaNotifyTarget | null | undefined {
  if (value === undefined || value === null) {
    return value;
  }
  const parsed = waNotifyTargetSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

const waChatScopeSchema = z.object({
  chat_id: z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .catch("")
    .transform(normalizeScopeChatId),
  is_group: z.boolean().nullable().catch(null),
});

/** Chat the request came from; null only when the request carried no wa_notify object. */
export type WaChatScope = z.infer<typeof waChatScopeSchema>;

/** Keeps the chat scope even when the delivery target is incomplete, so history search never widens. */
export function readWaChatScope(value: unknown): WaChatScope | null {
  const parsed = waChatScopeSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Reject unsupported suffixes before the shared normalizer can strip them. */
function normalizeScopeChatId(raw: string): string | null {
  const knownSuffix = !raw.includes("@") || /@(?:c\.us|lid|g\.us)$/i.test(raw);
  const normalized = knownSuffix ? normalizeCarmenChatId(raw) : null;
  const group = normalized ? isGroupChatId(normalized) : false;
  const valid =
    normalized && (group || /^\d{8,}@(?:c\.us|lid)$/i.test(normalized));
  return valid ? normalized : null;
}
