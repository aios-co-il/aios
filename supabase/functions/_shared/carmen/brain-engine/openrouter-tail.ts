/**
 * Carmen's own engine reads only the Google, Anthropic and OpenAI keys of the "llm"
 * integration. When those are missing or refused, the tenant's OpenRouter brain is the last
 * link of that chain, resolved exactly as if the user had picked it (resolveBrainEngine): its
 * route must be active, the user must hold its grant, and its owner must have approved client
 * data for it. Like the smart router, it runs unpicked only when marked free.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { sanitizeProfile } from "../brain-connections/profile.ts";
import { type BrainEngineTarget, resolveBrainEngine } from "./load.ts";
import { runsUnpicked } from "./plan.ts";

/** The chain with the tail's targets appended, each connection once. */
export function withBrainTail<T extends { connectionId?: string }>(
  chain: Array<T>,
  tail: Array<T>,
): Array<T> {
  const seen = new Set(
    chain.map((target) => target.connectionId).filter(Boolean),
  );
  return [
    ...chain,
    ...tail.filter(
      (target) => !target.connectionId || !seen.has(target.connectionId),
    ),
  ];
}

/**
 * Appends the tail to `chain` once, the first time it is called (when the chain runs out), so
 * the tail is read only on the turns that need it. Resolves true when a link was added.
 */
export function lazyBrainTail<T extends { connectionId?: string }>(
  chain: Array<T>,
  load?: () => Promise<Array<T>>,
): () => Promise<boolean> {
  let loaded = !load;
  return async () => {
    if (loaded || !load) {
      return false;
    }
    loaded = true;
    const tail = await load().catch((e) => {
      console.warn(
        `[brain-engine] OpenRouter tail skipped: ${e instanceof Error ? e.message : e}`,
      );
      return [] as Array<T>;
    });
    const added = withBrainTail(chain, tail).slice(chain.length);
    chain.push(...added);
    return added.length > 0;
  };
}

/**
 * A provider answer that moves Carmen's loop to the next link: a connected brain's failure,
 * a rate limit or exhausted balance, a key the provider refused (isRefusedKey), or a model this
 * endpoint cannot serve (for example a Responses-only OpenAI model on Chat Completions).
 */
export function movesToNextLink(
  status: number,
  body: string,
  connected: boolean,
): boolean {
  if (connected) {
    return true;
  }
  if (isRefusedKey(status, body) || status === 402 || status === 429) {
    return true;
  }
  return (
    isModelUnavailable(status, body) ||
    /insufficient_quota|exceeded its|spending cap|credit balance|RESOURCE_EXHAUSTED|quota/i.test(
      body,
    )
  );
}

/** The Hebrew reason Carmen records when a provider answer moves her loop to the next link. */
export function failoverReason(status: number, body: string): string {
  if (status === 429) {
    return "מגבלת קצב/קרדיט";
  }
  if (isRefusedKey(status, body)) {
    return "המפתח נדחה";
  }
  if (isModelUnavailable(status, body)) {
    return "המודל לא זמין";
  }
  return "קרדיט נגמר";
}

/** The provider refused the key itself; Gemini says so with a 400 instead of a 401. */
export function isRefusedKey(status: number, body: string): boolean {
  return (
    status === 401 ||
    status === 403 ||
    (status === 400 && /API key not valid|API_KEY_INVALID/i.test(body))
  );
}

/** OpenAI cannot run this model on Chat Completions: it is unknown, or not a chat model. */
export function isModelUnavailable(status: number, body: string): boolean {
  return (
    (status === 400 || status === 404) &&
    /not a chat model|model_not_found/i.test(body)
  );
}

/** The OpenRouter brain's targets for this request, or none when it may not run. */
export async function openRouterTail(
  sb: SupabaseClient,
  auth: { kind: "user" | "service"; userId: string | null } | null,
  body: { tenant_id?: unknown; agent_id?: unknown },
): Promise<Array<BrainEngineTarget>> {
  let tenantId = typeof body.tenant_id === "string" ? body.tenant_id : "";
  if (typeof body.agent_id === "string" && body.agent_id) {
    const { data: agent } = await sb
      .from("ai_agents")
      .select("tenant_id")
      .eq("id", body.agent_id)
      .maybeSingle();
    tenantId = agent?.tenant_id ?? tenantId;
  }
  if (!tenantId) {
    return [];
  }
  // Only a free brain runs without being picked (the smart router's rule): a paid one has no
  // budget ledger yet (AIO-211).
  const { data: conns } = await sb
    .from("carmen_brain_connections")
    .select("id, base_url, model, profile, key_last4")
    .eq("tenant_id", tenantId)
    .eq("kind", "chat_model")
    .eq("provider_preset", "openrouter")
    .order("created_at", { ascending: true });
  const connectionId = (conns ?? []).find((c: Record<string, unknown>) =>
    runsUnpicked({
      base_url: (c.base_url as string | null) ?? null,
      model: (c.model as string | null) ?? null,
      key_last4: (c.key_last4 as string | null) ?? null,
      profile: sanitizeProfile(c.profile),
    }),
  )?.id as string | undefined;
  if (!connectionId) {
    return [];
  }
  const { data: route } = await sb
    .from("agent_brain_routes")
    .select("slug")
    .eq("tenant_id", tenantId)
    .eq("route_type", "model")
    .eq("connection_id", connectionId)
    .eq("active", true)
    .order("slug", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!route?.slug) {
    return [];
  }
  const engine = await resolveBrainEngine(sb, auth, {
    brain_slug: route.slug,
    tenant_id: tenantId,
    agent_id: body.agent_id,
  });
  return engine.kind === "connections" ? engine.targets : [];
}
