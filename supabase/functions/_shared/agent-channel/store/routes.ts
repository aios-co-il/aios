import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { BrainRouteRow } from "../types.ts";
import { DEFAULT_BRAIN_ROUTE_SEEDS } from "../types.ts";

export async function ensureDefaultRoutes(
  sb: SupabaseClient,
  tenantId: string,
  agentId: string | null,
): Promise<Array<BrainRouteRow>> {
  // Seed only slugs the tenant never had: a route hidden from the picker
  // (active = false, Carmen settings → מוחות) must stay hidden.
  const { data: existing } = await sb
    .from("agent_brain_routes")
    .select("*")
    .eq("tenant_id", tenantId);
  const have = new Set((existing || []).map((r: { slug: string }) => r.slug));
  const missing = DEFAULT_BRAIN_ROUTE_SEEDS.filter(
    (seed) => !have.has(seed.slug),
  );
  if (missing.length) {
    const rows = missing.map((seed) => ({
      tenant_id: tenantId,
      agent_id: agentId,
      slug: seed.slug,
      label: seed.label,
      route_type: seed.route_type,
      provider: seed.provider,
      config: seed.config,
      active: seed.active ?? true,
    }));
    const { error } = await sb
      .from("agent_brain_routes")
      .upsert(rows, { onConflict: "tenant_id,slug" });
    if (error) {
      console.error("[agent-channel] seed routes failed", error.message);
    }
  }

  const parliament = (existing || []).find(
    (r: { slug: string }) => r.slug === "parliament",
  ) as BrainRouteRow | undefined;
  if (parliament) {
    const cfg =
      parliament.config && typeof parliament.config === "object"
        ? { ...parliament.config }
        : {};
    const seats = Array.isArray(cfg.seats) ? cfg.seats.map(String) : [];
    if (!seats.includes("codex")) {
      await sb
        .from("agent_brain_routes")
        .update({
          label: "שולחן אבירים · Cursor + Grok + Codex",
          config: {
            ...cfg,
            seats: [...(seats.length ? seats : ["cursor", "grok"]), "codex"],
            chair: "carmen",
          },
        })
        .eq("id", parliament.id);
    }
  }

  const { data: all } = await sb
    .from("agent_brain_routes")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("active", true);
  return (all ||
    (existing || []).filter((r: { active: boolean }) => r.active) ||
    []) as Array<BrainRouteRow>;
}

export async function loadRoute(
  sb: SupabaseClient,
  tenantId: string,
  opts: { routeId?: string | null; slug?: string | null },
): Promise<BrainRouteRow | null> {
  const routes = await ensureDefaultRoutes(sb, tenantId, null);
  if (opts.routeId && !opts.routeId.startsWith("fallback-")) {
    const hit = routes.find((r) => r.id === opts.routeId);
    if (hit) {
      return hit;
    }
    const { data } = await sb
      .from("agent_brain_routes")
      .select("*")
      .eq("id", opts.routeId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (data) {
      return data as BrainRouteRow;
    }
  }
  const slug = opts.slug || "cursor";
  return (
    routes.find((r) => r.slug === slug) ||
    routes.find((r) => r.slug === "cursor") ||
    routes.find((r) => r.route_type === "internal") ||
    null
  );
}
