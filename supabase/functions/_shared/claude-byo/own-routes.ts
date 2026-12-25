/** A person's own Claude connections in an org (AIOS × Claude): whether they may use them, and their WhatsApp routes. */
import type { DbClient } from "../supabase-clients.ts";

export type OwnRoute = {
  id: string;
  allowed_phones: Array<string>;
  link: { integration_id: string | null };
};

/** The org's switch is on and the person is still a member of it. */
export async function mayUseOwnClaude(
  sb: DbClient,
  tenantId: string,
  userId: string,
): Promise<boolean> {
  const [settings, member] = await Promise.all([
    sb
      .from("tenant_claude_settings")
      .select("claude_byo_enabled")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    sb
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .limit(1),
  ]);
  const error = settings.error ?? member.error;
  if (error) {
    throw new Error(`own Claude access: ${error.message}`);
  }
  return (
    settings.data?.claude_byo_enabled === true && (member.data ?? []).length > 0
  );
}

/** The active WhatsApp routes of the person's own connections. */
export async function ownRoutes(
  sb: DbClient,
  tenantId: string,
  userId: string,
): Promise<Array<OwnRoute>> {
  const { data: links, error: linksError } = await sb
    .from("tenant_claude_links")
    .select("id, integration_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .neq("status", "disabled");
  if (linksError) {
    throw new Error(`own Claude links: ${linksError.message}`);
  }
  if (!links?.length) {
    return [];
  }
  const { data: routes, error } = await sb
    .from("tenant_claude_routes")
    .select("id, link_id, allowed_phones")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .eq("delivery", "routine_fire")
    .in(
      "link_id",
      links.map((link) => link.id),
    );
  if (error) {
    throw new Error(`own Claude routes: ${error.message}`);
  }
  return (routes ?? []).flatMap((route) => {
    const link = links.find((candidate) => candidate.id === route.link_id);
    return link
      ? [{ id: route.id, allowed_phones: route.allowed_phones, link }]
      : [];
  });
}
