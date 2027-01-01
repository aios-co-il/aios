import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** The details of a new client that can match one that already exists. */
export type NewClientDetails = {
  name: string;
  phone?: string;
  email?: string;
};

export type SimilarClients = {
  /** The similar clients the user may read. */
  clients: Database["public"]["Functions"]["find_similar_clients"]["Returns"];
  /** Another one exists that the user may not read; nothing else is known of it. */
  hidden: boolean;
};

/** Clients of the organization with the same name, phone or email. */
export async function findSimilarClients(
  sb: Pick<SupabaseClient<Database>, "rpc">,
  tenantId: string,
  details: NewClientDetails,
): Promise<SimilarClients> {
  const args = {
    p_tenant_id: tenantId,
    p_name: details.name,
    p_phone: details.phone || undefined,
    p_email: details.email || undefined,
  };
  const visible = await sb.rpc("find_similar_clients", args);
  if (visible.error) {
    throw visible.error;
  }
  const hidden = await sb.rpc("similar_client_exists", {
    ...args,
    p_known: visible.data.map((client) => client.id),
  });
  if (hidden.error) {
    throw hidden.error;
  }
  return { clients: visible.data, hidden: hidden.data };
}
