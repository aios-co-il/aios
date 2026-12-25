/**
 * The private WhatsApp chat a person keeps with their own Claude (AIOS × Claude): where a reminder
 * they asked that Claude for arrives. It is read from their own active connection only, so nothing
 * a caller sends can name another line, phone or org.
 */
import type { DbClient } from "../supabase-clients.ts";
import { phoneListed } from "../project-routes/phones.ts";
import { toGatewayPhone } from "../telephony/phone.ts";

export type OwnChat = {
  integrationId: string;
  phone: string;
  /** The person last wrote there in a voice note, so what they get is also spoken. */
  spoken: boolean;
};

type OwnRoute = {
  id: string;
  allowed_phones: Array<string>;
  link: { integration_id: string | null };
};

/**
 * The person's chat with their own Claude in this org, or null when none is connected. `phone` keeps
 * to the chat a reminder was asked from, since one connection may allow several phones.
 */
export async function ownClaudeChat(
  sb: DbClient,
  tenantId: string,
  userId: string,
  phone?: string,
): Promise<OwnChat | null> {
  if (!(await mayUseOwnClaude(sb, tenantId, userId))) {
    return null;
  }
  const routes = await ownRoutes(sb, tenantId, userId);
  if (routes.length === 0) {
    return null;
  }
  return (await lastChat(sb, tenantId, routes, phone)) ?? onlyChat(routes);
}

/** The org's switch is on and the person is still a member of it. */
async function mayUseOwnClaude(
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
async function ownRoutes(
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

/** The chat of the person's last WhatsApp message to their Claude, while the route still allows it. */
async function lastChat(
  sb: DbClient,
  tenantId: string,
  routes: ReadonlyArray<OwnRoute>,
  phone?: string,
): Promise<OwnChat | null> {
  const requests = sb
    .from("tenant_claude_requests")
    .select("route_id, integration_id, chat_phone, voice_note")
    .eq("tenant_id", tenantId)
    .in(
      "route_id",
      routes.map((route) => route.id),
    )
    .not("chat_phone", "is", null);
  const { data, error } = await (
    phone ? requests.eq("chat_phone", phone) : requests
  )
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`own Claude last request: ${error.message}`);
  }
  const route = routes.find((candidate) => candidate.id === data?.route_id);
  if (!route || !data?.integration_id || !data.chat_phone) {
    return null;
  }
  const line = route.link.integration_id;
  const stillTheirs =
    phoneListed(data.chat_phone, route.allowed_phones) &&
    (!line || line === data.integration_id);
  return stillTheirs
    ? {
        integrationId: data.integration_id,
        phone: data.chat_phone,
        spoken: data.voice_note,
      }
    : null;
}

/** Before a first message: the one phone of a connection tied to a line; several phones are a guess. */
function onlyChat(routes: ReadonlyArray<OwnRoute>): OwnChat | null {
  for (const route of routes) {
    const line = route.link.integration_id;
    if (line && route.allowed_phones.length === 1) {
      return {
        integrationId: line,
        phone: toGatewayPhone(route.allowed_phones[0]),
        spoken: false,
      };
    }
  }
  return null;
}
