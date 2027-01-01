import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolInputObjectSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { NO_USER } from "./phone-ring-state.ts";
import { ringUserId } from "./phone-ring-user.ts";

const inputSchema = toolInputObjectSchema.pipe(
  z.object({ id: optionalToolTextSchema.pipe(z.string().uuid()) }),
);

/** Cancels one of the caller's own rings, or deletes one of their meeting rules. */
export async function executeCancelPhoneRing(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
) {
  const parsed = inputSchema.safeParse(args);
  if (!parsed.success) {
    return { error: "לא בוטל: חסר id של צלצול או כלל מ-list_phone_rings." };
  }
  const { supabase, tenantId } = context;
  const userId = await ringUserId(context);
  if (!userId) {
    return { error: NO_USER };
  }
  const { data: ring, error } = await supabase
    .from("phone_reminders")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .is("cancelled_at", null)
    .select("text")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (ring) {
    return { success: true, cancelled: ring.text, note: REACHES_PHONE };
  }
  const { data: rule, error: ruleError } = await supabase
    .from("phone_meeting_rules")
    .delete()
    .eq("id", parsed.data.id)
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .select("meetings, minutes_before")
    .maybeSingle();
  if (ruleError) {
    throw ruleError;
  }
  return rule
    ? { success: true, cancelled_rule: rule, note: REACHES_PHONE }
    : {
        error:
          "לא בוטל: אין צלצול או כלל כזה של המשתמש. קראי ל-list_phone_rings.",
      };
}

const REACHES_PHONE =
  "הביטול מגיע לטלפון תוך עד עשר דקות, כשהטלפון מחובר לאינטרנט.";
