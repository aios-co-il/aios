import { requiresApproval } from "../../../../supabase/functions/github-agent/actions/approval-decision.ts";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

/** Send support input and validate the untrusted response before exposing it to the view. */
export async function sendSupportMessage(tenantId: string, message: string) {
  const { data, error } = await supabase.functions.invoke("github-agent", {
    body: { action: "chat_support", tenant_id: tenantId, message },
  });
  if (error) {
    throw error;
  }

  return parseChatSupportResponse(data);
}

const text = z
  .union([z.string(), z.number()])
  .transform(String)
  .optional()
  .catch(rejectedResponseField);

const chatSupportResponseSchema = z.object({
  response: text,
  action_needed: z
    .string()
    .nullish()
    .transform((value) => value ?? undefined)
    .catch(rejectedResponseField),
  requires_approval: z
    .union([z.boolean(), z.enum(["true", "false"]), z.null(), z.undefined()])
    .transform(requiresApproval)
    .catch((ctx) => {
      rejectedResponseField(ctx);
      return false;
    }),
  severity: text,
});

export type ChatSupportResponse = z.infer<typeof chatSupportResponseSchema>;

/** github-agent chat_support reply; null when the body is not an object. */
export function parseChatSupportResponse(
  data: unknown,
): ChatSupportResponse | null {
  const parsed = chatSupportResponseSchema.safeParse(data);

  if (!parsed.success && data != null) {
    rejectedResponseField({ error: parsed.error });
  }

  return parsed.success ? parsed.data : null;
}

/** Record rejected response paths before fallbacks without logging private values. */
function rejectedResponseField(ctx: { error: z.ZodError }): undefined {
  console.warn("Rejected GitHub response field", {
    paths: ctx.error.issues.map((issue) => issue.path),
  });
  return undefined;
}
