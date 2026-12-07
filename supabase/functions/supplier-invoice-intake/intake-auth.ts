// Checks the x-intake-secret header the daily Claude task sends against
// SUPPLIER_INVOICE_INTAKE_SECRET. Both sides are trimmed, so a secret pasted
// with a trailing newline or space still matches.
import { timingSafeEqualStr } from "../_shared/timing-safe-equal.ts";

/** Why a request was let in or refused; logged on refusal, never the values. */
export type IntakeAuth = "ok" | "not_configured" | "missing" | "mismatch";

export function checkIntakeSecret(
  expected: string | undefined,
  received: string | null,
): IntakeAuth {
  const secret = expected?.trim() ?? "";
  const given = received?.trim() ?? "";
  if (!secret) {
    return "not_configured";
  }
  if (!given) {
    return "missing";
  }
  return timingSafeEqualStr(secret, given) ? "ok" : "mismatch";
}
