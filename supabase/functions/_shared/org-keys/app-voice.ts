/**
 * Whose keys a member's voice in the app runs on (live calls and read-aloud), when they have no
 * personal key of their own: the org's choice, and where nobody chose, AIOS's keys for the owner
 * and outside Production only.
 */
import { orgVoiceKeyAllowed } from "../carmen/voice-access.ts";
import { type DbClient, serviceClient } from "../supabase-clients.ts";
import type { Caller } from "../userKey.ts";
import { type OrgSpeechKeys, orgSpeechKeys } from "../voice/speech-keys.ts";
import { resolveTenantId } from "../../carmen-realtime-session/agent-profile.ts";
import { orgKeySource } from "./key-source.ts";

export type AppVoiceKeys =
  /** `tenantId`: the org whose daily limits count, or null for a caller without one. */
  | { payer: "aios"; tenantId: string | null }
  | ({ payer: "org"; tenantId: string } & OrgSpeechKeys)
  /** Not on any shared key: the member needs a personal one. */
  | { payer: "none" };

/** Reads the choice of the org the caller asks for (their active one without it), if they are in it. */
export async function appVoiceKeys(
  caller: Caller,
  requestedTenantId: unknown,
  db: DbClient = serviceClient(),
  appEnv: string | undefined = Deno.env.get("APP_ENV"),
): Promise<AppVoiceKeys> {
  const tenantId = await resolveTenantId(db, caller.id, requestedTenantId);
  const source = tenantId ? await orgKeySource(db, tenantId) : null;
  if (tenantId && source === "org") {
    const own = await orgSpeechKeys(db, tenantId);
    return own ? { payer: "org", tenantId, ...own } : { payer: "none" };
  }
  return source === "aios" || orgVoiceKeyAllowed(caller.email, appEnv)
    ? { payer: "aios", tenantId }
    : { payer: "none" };
}
