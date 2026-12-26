import { isNonProductionAppEnv } from "../../app-env.ts";
import { SYSTEM_AI_TENANT_ID } from "../../openai/resolve-key.ts";

type EnvReader = (name: string) => string | undefined;

/**
 * Whether the org's dictation gets the live correction: every org outside Production; on
 * Production the ids in LIVE_CORRECTION_TENANTS ("*" for all), or AIOS's own org while the
 * secret is unset. An unknown org is off.
 */
export function liveCorrectionOn(
  tenantId: string | null | undefined,
  env: EnvReader = (name) => Deno.env.get(name),
): boolean {
  if (!tenantId) {
    return false;
  }
  if (isNonProductionAppEnv(env("APP_ENV"))) {
    return true;
  }
  const listed = env("LIVE_CORRECTION_TENANTS")?.trim() || SYSTEM_AI_TENANT_ID;
  return (
    listed === "*" ||
    listed
      .split(",")
      .map((id) => id.trim())
      .includes(tenantId)
  );
}
