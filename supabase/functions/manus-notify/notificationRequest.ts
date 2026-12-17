import { z } from "npm:zod@3.25.76";
import {
  isGroupChatId,
  normalizeNotifyPhone,
} from "../_shared/carmen-notify-target.ts";

const notifySchema = z.object({
  tenant_id: z.string().trim(),
  message: z.string().trim(),
  chat_id: z
    .string()
    .trim()
    .refine(
      (chatId) =>
        !isGroupChatId(chatId) && normalizeNotifyPhone(chatId) !== null,
      { message: "chat_id must identify a private phone" },
    )
    .optional(),
});

/** Refuse invalid explicit destinations before any recipient fallback. */
export function readNotifyRequest(value: unknown) {
  return notifySchema.safeParse(value);
}

const notifyStepSchema = z
  .object({
    green_api_integration_id: z.string().optional().catch(undefined),
    integration_id: z.string().optional().catch(undefined),
  })
  .catch({});

/** Read the configured delivery identifiers from the stored action step. */
export function readNotifyStep(value: unknown) {
  return notifyStepSchema.parse(value);
}
