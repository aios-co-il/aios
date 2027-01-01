import { CLIENT_ACCESS_QUESTION } from "../../../_shared/client-access/outcome.ts";
import type { ClientToolContext } from "../client-contracts.ts";

type NewClient = { name: string; phone?: string | null; email?: string | null };

/**
 * What the tool answers instead of opening a client like one the organization
 * has (same name, phone or email), or null when there is none. A client the
 * requester may not see is only said to exist, never named.
 */
export async function similarClientWarning(
  client: NewClient,
  context: ClientToolContext,
) {
  const { supabase, tenantId } = context;
  const { data: similar, error } = await supabase.rpc("find_similar_clients", {
    p_tenant_id: tenantId,
    p_name: client.name,
    p_phone: client.phone || undefined,
    p_email: client.email || undefined,
  });
  if (error) {
    throw error;
  }
  if (!similar.length) {
    return null;
  }

  const visibleIds = await visibleClientIds(
    similar.map((row) => row.id),
    context,
  );
  const visible = similar.filter((row) => visibleIds.includes(row.id));
  const hidden = visible.length < similar.length;
  return {
    created: false,
    reason: "similar_client_exists",
    similar_clients: visible,
    hidden_similar_client: hidden,
    note: [
      "לא נפתח לקוח: כבר קיים בארגון לקוח עם אותו שם, טלפון או אימייל.",
      hidden &&
        `יש לקוח דומה שלמבקש אין הרשאה לראות, ואפשר לומר רק את זה. לשאול את המבקש: "${CLIENT_ACCESS_QUESTION}" אם כן, לקרוא שוב עם request_assignment=true.`,
      "לפתוח לקוח נוסף רק אחרי שהמבקש אישר, עם open_anyway=true.",
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/**
 * The ids the requester may see: a manager sees what the tenant guard lets
 * through, anyone else also needs the access the screens give them, and a
 * requester who is not a known person sees none.
 */
async function visibleClientIds(
  ids: Array<string>,
  context: ClientToolContext,
): Promise<Array<string>> {
  const { supabase, tenantId, isManagerRole } = context;
  const { data, error } = await supabase
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .in("id", ids);
  if (error) {
    throw error;
  }
  const inScope = data.map((row) => row.id);
  if (isManagerRole) {
    return inScope;
  }

  const userId = context.humanRequesterUserId ?? context.actorUserId;
  if (!userId) {
    return [];
  }
  const allowed = await Promise.all(
    inScope.map(async (id) => {
      const access = await supabase.rpc("user_can_access_client", {
        _user_id: userId,
        _client_id: id,
      });
      if (access.error) {
        throw access.error;
      }
      return access.data;
    }),
  );
  return inScope.filter((_id, index) => allowed[index]);
}
