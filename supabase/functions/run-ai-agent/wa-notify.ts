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
    connection_user_id: z.string(),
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

/** Chat the request came from; null only when the request carried no wa_notify object. */
export interface WaChatScope {
  chat_id: string | null;
  is_group: boolean | null;
}

/** Keeps the chat scope even when the delivery target is incomplete, so history search never widens. */
export function readWaChatScope(value: unknown): WaChatScope | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const chatId = "chat_id" in value ? value.chat_id : undefined;
  const isGroup = "is_group" in value ? value.is_group : undefined;
  const raw =
    typeof chatId === "string" || typeof chatId === "number"
      ? String(chatId).trim()
      : "";
  const knownSuffix = !raw.includes("@") || /@(?:c\.us|lid|g\.us)$/i.test(raw);
  const normalized = knownSuffix ? normalizeCarmenChatId(raw) : null;
  const group = normalized ? isGroupChatId(normalized) : false;
  const valid =
    normalized && (group || /^\d{8,}@(?:c\.us|lid)$/i.test(normalized));
  return {
    chat_id: valid ? normalized : null,
    is_group: typeof isGroup === "boolean" ? isGroup : null,
  };
}
