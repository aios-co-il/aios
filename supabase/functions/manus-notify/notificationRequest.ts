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
    green_api_integration_id: z.unknown().optional(),
    integration_id: z.unknown().optional(),
  })
  .catch({});

/** Read the configured delivery identifiers from the stored action step. */
export function readNotifyStep(value: unknown) {
  const fields = notifyStepSchema.parse(value);
  const integrationId =
    fields.green_api_integration_id || fields.integration_id || null;

  if (integrationId !== null && typeof integrationId !== "string") {
    console.error("[manus-notify] invalid configured integration identifier");
    return null;
  }

  return { integrationId };
}
