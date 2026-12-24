import { appOrigin } from "../carmen/skin-gallery.ts";
import type { DbClient } from "../supabase-clients.ts";
import { newToken, sha256Hex } from "./token.ts";

/** Which card an onboarding link is for; null for an open link that the chat binds to a new lead. */
export type OnboardingTarget = { kind: "client" | "lead"; id: string };

/** What the owner already told before the link was made, so the chat does not ask it again. */
export type OnboardingKnown = {
  name?: string;
  business?: string;
  need?: string;
};

/**
 * Creates an onboarding chat link for a client or lead of `tenantId` (or for no card yet, when
 * `target` is null) with the org's default question set, and returns its token (shown once; only its SHA-256 is stored). Null when the org
 * has no question set. The caller has already established that the card belongs to the org.
 * `known` comes from the conversation that made the link, never from another card. `ipHash` is
 * set only on a link the public start page made, so its per-IP limit can count them.
 */
export async function createOnboardingLink(
  db: DbClient,
  tenantId: string,
  target: OnboardingTarget | null,
  createdBy: string | null,
  known: OnboardingKnown = {},
  ipHash: string | null = null,
): Promise<string | null> {
  const { data: set, error } = await db
    .from("onboarding_question_sets")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("key", "default")
    .maybeSingle();
  if (error) {
    throw new Error(`question set lookup failed: ${error.message}`);
  }
  if (!set) {
    console.warn(`onboarding link: org ${tenantId} has no question set`);
    return null;
  }

  const token = newToken();
  const { error: insertError } = await db.from("onboarding_links").insert({
    tenant_id: tenantId,
    client_id: target?.kind === "client" ? target.id : null,
    lead_id: target?.kind === "lead" ? target.id : null,
    question_set_id: set.id,
    token_hash: await sha256Hex(token),
    created_by: createdBy,
    known: cleanKnown(known),
    ip_hash: ipHash,
  });
  if (insertError) {
    throw new Error(`link insert failed: ${insertError.message}`);
  }
  return token;
}

/** The known fields that have text, each trimmed and cut to fit. */
function cleanKnown(known: OnboardingKnown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of ["name", "business", "need"] as const) {
    const value = known[key]?.trim();
    if (value) {
      out[key] = value.slice(0, 300);
    }
  }
  return out;
}

/** The public onboarding page for a token on the AIOS app (APP_URL, else aios.co.il). */
export function onboardingPageUrl(token: string): string {
  return `${appOrigin(null, Deno.env.get("APP_URL"))}/onboarding/${token}`;
}
