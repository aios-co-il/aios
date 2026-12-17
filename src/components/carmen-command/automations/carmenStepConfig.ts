import { z } from "zod";

const stepConfigSchema = z.object({
  carmen_session_mode: z.unknown().optional(),
  carmen_integration_id: z.unknown().optional(),
  trigger_keywords: z.unknown().optional(),
  trigger_keyword: z.unknown().optional(),
});
export type StepConfig = z.infer<typeof stepConfigSchema>;

/** Read Carmen's trigger fields while retaining legacy stringified JSON support. */
export function asConfig(value: unknown): StepConfig {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (error) {
      console.error("[carmen-automations] invalid legacy configuration", error);
      return {};
    }
  }
  return stepConfigSchema.safeParse(value).data ?? {};
}
