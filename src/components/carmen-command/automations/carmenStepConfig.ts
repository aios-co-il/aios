import { z } from "zod";

const stepConfigSchema = z.object({
  carmen_session_mode: z.boolean().optional().catch(undefined),
  carmen_integration_id: z.string().optional().catch(undefined),
  trigger_keywords: z.array(z.unknown()).optional().catch(undefined),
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
