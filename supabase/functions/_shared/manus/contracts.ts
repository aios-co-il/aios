import { z } from "npm:zod@3.25.76";

import type { Json } from "../database.types.ts";

const optionalString = z.string().optional().catch(undefined);

const settingsSchema = z
  .object({
    api_key: optionalString,
    webhook_id: optionalString,
    webhook_url: optionalString,
    instance_id: optionalString,
    webhook_secret: optionalString,
    country_code: optionalString,
    status: optionalString,
    phone_number: optionalString,
  })
  .catch({});

export type ManusSettings = z.infer<typeof settingsSchema>;

/** Validate the Manus integration fields before exposing them to callers. */
export function readManusSettings(value: unknown): ManusSettings {
  return settingsSchema.parse(value);
}

/** Preserve unrelated storage fields when updating Manus integration settings. */
export function mergeManusSettings(
  value: Json | undefined,
  patch: ManusSettings,
): Json {
  const stored =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const definedPatch = Object.fromEntries(
    Object.entries(patch).filter(([, field]) => field !== undefined),
  );
  return { ...stored, ...definedPatch };
}

/** Keep raw gateway data opaque until its specific response schema is applied. */
export function parseJsonOrRaw(text: string): Json {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

const gatewaySchema = z
  .object({
    success: z.boolean().optional().catch(undefined),
    error: optionalString,
    messageId: optionalString,
    status: optionalString,
    phoneNumber: optionalString,
  })
  .catch({});

/** Fields consumed from a Manus WhatsApp gateway response. */
export function readGatewayResponse(value: unknown) {
  return gatewaySchema.parse(value);
}

const errorSchema = z
  .object({ message: optionalString, name: optionalString })
  .catch({});

/** Read a string message from an error-like value. */
export function thrownMessage(value: unknown): string | undefined {
  return errorSchema.parse(value).message;
}

/** Read a string name from an error-like value. */
export function thrownName(value: unknown): string | undefined {
  return errorSchema.parse(value).name;
}
