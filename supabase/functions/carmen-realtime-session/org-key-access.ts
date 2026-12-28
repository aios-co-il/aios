import type { Caller } from "../_shared/userKey.ts";
import { claimKeyTrial } from "../_shared/carmen/key-trial.ts";
import { orgVoiceKeyAllowed } from "../_shared/carmen/voice-access.ts";

/**
 * May this call run on the org key? Owners and everyone outside Production may; so may a member
 * of an org on a key trial, and that takes one of the org's calls for today.
 */
export async function mayCallOnOrgKey(
  caller: Caller,
  tenantId: unknown,
  appEnv: string | undefined = Deno.env.get("APP_ENV"),
  claim: typeof claimKeyTrial = claimKeyTrial,
): Promise<boolean> {
  return (
    orgVoiceKeyAllowed(caller.email, appEnv) ||
    !!(await claim(caller.id, "call", tenantId))
  );
}
