/** Two orgs and two people: Dani and Raya in org-1, each with their own Claude connection. */
export function ownChatTables(): Record<
  string,
  Array<Record<string, unknown>>
> {
  return {
    tenant_claude_settings: [
      { tenant_id: "org-1", claude_byo_enabled: true },
      { tenant_id: "org-2", claude_byo_enabled: true },
    ],
    tenant_users: [
      { tenant_id: "org-1", user_id: "dani" },
      { tenant_id: "org-1", user_id: "raya" },
      { tenant_id: "org-2", user_id: "dani" },
    ],
    tenant_claude_links: [
      link("link-dani", "dani", "line-dani"),
      link("link-raya", "raya", "line-raya"),
    ],
    tenant_claude_routes: [
      route("route-dani", "link-dani", ["972500000001"]),
      route("route-raya", "link-raya", ["972500000002"]),
    ],
    tenant_claude_requests: [],
    tenant_member_phones: [],
  };
}

/** A WhatsApp message that woke Dani's Claude. */
export function daniRequest(over: Record<string, unknown> = {}) {
  return {
    tenant_id: "org-1",
    route_id: "route-dani",
    integration_id: "line-dani",
    chat_phone: "972500000001",
    voice_note: true,
    ...over,
  };
}

/** One person's connection in org-1. */
function link(id: string, userId: string, line: string) {
  return {
    id,
    tenant_id: "org-1",
    user_id: userId,
    integration_id: line,
    status: "pending",
  };
}

/** The phones that wake a connection in org-1. */
function route(id: string, linkId: string, phones: Array<string>) {
  return {
    id,
    tenant_id: "org-1",
    link_id: linkId,
    active: true,
    delivery: "routine_fire",
    allowed_phones: phones,
  };
}
