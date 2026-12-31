import type { Caller } from "../_shared/userKey.ts";
import { getUserOpenAIKey } from "../_shared/userKey.ts";
import { appVoiceKeys } from "../_shared/org-keys/app-voice.ts";
import { OrgKeyMissingError } from "../_shared/org-keys/missing-key.ts";
import { resolveOpenAIKey } from "../_shared/openai/resolve-key.ts";
import {
  type OrgVoiceAgent,
  readOrgVoiceAgent,
} from "../_shared/org-voice-agent/store.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import type { ElevenLabsAccess } from "./elevenlabs-reply.ts";
import { elevenLabsConfig } from "./elevenlabs-session.ts";

/** Why a call may not start; the app shows `message` as it is. */
export type CallRefusal = { error: string; message: string };

/** The OpenAI key a call runs on and who pays for it, or why there is none. */
export type CallKey =
  | { ok: true; key: string; payer: "personal" | "aios" | "org" }
  | { ok: false; status: 403 | 500; refusal: CallRefusal };

type Deps = {
  personal: typeof getUserOpenAIKey;
  shared: typeof appVoiceKeys;
  aios: typeof resolveOpenAIKey;
};

const DEPS: Deps = {
  personal: getUserOpenAIKey,
  shared: appVoiceKeys,
  aios: resolveOpenAIKey,
};

/** The caller's personal key first, then the keys their org runs on. */
export async function openAiCallKey(
  caller: Caller,
  tenantId: unknown,
  deps: Deps = DEPS,
): Promise<CallKey> {
  const personal = await deps.personal(caller.id);
  if (personal) {
    return { ok: true, key: personal, payer: "personal" };
  }
  const shared = await deps.shared(caller, tenantId);
  if (shared.payer === "none") {
    return {
      ok: false,
      status: 403,
      refusal: {
        error: "personal_key_required",
        message: "כדי להשתמש בכרמן יש להזין API key אישי של OpenAI בפרופיל שלך",
      },
    };
  }
  if (shared.payer === "org") {
    const missing = new OrgKeyMissingError("OpenAI");
    return shared.openai
      ? { ok: true, key: shared.openai, payer: "org" }
      : {
          ok: false,
          status: 403,
          refusal: { error: missing.code, message: missing.message },
        };
  }
  const key = await deps.aios();
  return key
    ? { ok: true, key, payer: "aios" }
    : {
        ok: false,
        status: 500,
        refusal: {
          error:
            "No OpenAI key available (OPENAI_API_KEY secret is not set, and the system org's key is missing or could not be read)",
          message: "השיחה הקולית לא זמינה כרגע",
        },
      };
}

/**
 * The ElevenLabs account a call may run on. An org on its own keys calls on the agent prepared in
 * its own account (org-voice-agent); without one its calls go to OpenAI on its own key, never to
 * AIOS's ElevenLabs.
 */
export async function elevenLabsCallAccess(
  caller: Caller,
  tenantId: unknown,
  shared: typeof appVoiceKeys = appVoiceKeys,
  orgAgent: (tenantId: string) => Promise<OrgVoiceAgent | null> = (id) =>
    readOrgVoiceAgent(serviceClient(), id),
): Promise<ElevenLabsAccess> {
  const keys = await shared(caller, tenantId);
  if (keys.payer === "none") {
    return { allowed: false };
  }
  if (keys.payer === "aios") {
    const config = elevenLabsConfig((name) => Deno.env.get(name));
    return { allowed: true, config };
  }
  const agent = keys.elevenLabs ? await orgAgent(keys.tenantId) : null;
  return {
    allowed: true,
    config:
      agent && keys.elevenLabs ? { apiKey: keys.elevenLabs, ...agent } : null,
  };
}
