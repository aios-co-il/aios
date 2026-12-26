import type { DbClient } from "../../_shared/supabase-clients.ts";
import { financeRoutes } from "./routes/finance.ts";

/** Roles that see the org's finance without a permission row, as in has_finance_permission. */
const FINANCE_ROLES: ReadonlyArray<string> = ["owner", "super_admin"];

/** user_permissions modules that open the finance screens for reading. */
const FINANCE_READ_MODULES: ReadonlyArray<string> = ["finance", "finance_view"];

export const FINANCE_FORBIDDEN_HE =
  "אין לך הרשאה לנתוני הכספים של הארגון. בעלי הארגון יכולים לתת אותה במסך ההרשאות.";

/** The verified caller of one tool call, as executeTool receives it. */
export type FinanceCaller = {
  tenantId: string;
  userId: string | null;
  callerRole?: string | null;
  callerPhone?: string | null;
  surface?: string | null;
};

export type FinanceRefusal = { error: "finance_forbidden"; message: string };

/**
 * The refusal of a finance tool for a person who may not open the org's finance
 * screens, or null when the call may run. The rule is the one of the finance
 * tables' RLS (`has_finance_permission`), which the service role skips; that
 * function reads the user's active org, so the permission is read here for the
 * org of the run. A run no person started (a scheduled automation) is not refused.
 * A failed read refuses.
 */
export async function financeRefusal(
  db: DbClient,
  toolName: string,
  caller: FinanceCaller,
): Promise<FinanceRefusal | null> {
  if (!Object.hasOwn(financeRoutes, toolName) || !startedByPerson(caller)) {
    return null;
  }
  if (caller.callerRole && FINANCE_ROLES.includes(caller.callerRole)) {
    return null;
  }
  if (await hasFinanceModule(db, caller)) {
    return null;
  }
  console.warn("[finance-access] refused", {
    tool: toolName,
    tenantId: caller.tenantId,
    role: caller.callerRole ?? null,
  });
  return { error: "finance_forbidden", message: FINANCE_FORBIDDEN_HE };
}

/** Whether a person is behind the call: a login, a role, a phone or a WhatsApp chat. */
function startedByPerson(caller: FinanceCaller): boolean {
  return (
    !!caller.userId ||
    !!caller.callerRole ||
    !!caller.callerPhone ||
    caller.surface === "whatsapp"
  );
}

/** Whether the user was given a finance module in this org. */
async function hasFinanceModule(
  db: DbClient,
  caller: FinanceCaller,
): Promise<boolean> {
  if (!caller.userId) {
    return false;
  }
  const { data, error } = await db
    .from("user_permissions")
    .select("module")
    .eq("tenant_id", caller.tenantId)
    .eq("user_id", caller.userId)
    .eq("can_access", true);
  if (error) {
    console.error("[finance-access] permission read failed", error.message);
    return false;
  }
  return (data ?? []).some((row) =>
    FINANCE_READ_MODULES.includes(String(row.module)),
  );
}
