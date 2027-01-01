/** Who may post a project's answer. */
import { bearerToken } from "../_shared/automation-run-auth.ts";
import {
  isServiceKey,
  timingSafeEqualStr,
} from "../_shared/timing-safe-equal.ts";
import type { ProjectReplyDeps } from "./handler.ts";

/** Whether the bearer is the shared Claude secret or this project's service-role key. */
export function authorized(
  header: string | null,
  deps: Pick<ProjectReplyDeps, "bearerSecret" | "serviceRoleKey">,
): boolean {
  const token = bearerToken(header);
  if (!token) {
    return false;
  }
  const secret = (deps.bearerSecret || "").trim();
  return (
    (secret !== "" && timingSafeEqualStr(token, secret)) ||
    isServiceKey(token, (deps.serviceRoleKey || "").trim())
  );
}
