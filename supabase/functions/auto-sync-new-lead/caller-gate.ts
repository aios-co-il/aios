import {
  bearerFrom,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { isServiceKey } from "../_shared/timing-safe-equal.ts";

/** True when the bearer is one of the project's service keys (timing-safe). */
export function isServiceCaller(req: Request): boolean {
  const token = bearerFrom(req.headers.get("authorization")) ?? "";
  const serviceKeys = projectServiceRoleKeys((name) => Deno.env.get(name));
  return serviceKeys.some((key) => isServiceKey(token, key));
}
