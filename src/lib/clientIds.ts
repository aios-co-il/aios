import { supabase } from "@/integrations/supabase/client";

/**
 * The clients the signed-in user works on, whichever organization is open:
 * their team's, and for SEO staff the SEO clients of every organization they
 * belong to. The database decides (`get_user_client_ids`).
 */
export async function fetchCallerClientIds(): Promise<Array<string>> {
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (authError) {
    throw authError;
  }
  const userId = auth.session?.user.id;
  if (!userId) {
    return [];
  }
  const { data, error } = await supabase.rpc("get_user_client_ids", {
    _user_id: userId,
  });
  if (error) {
    throw error;
  }
  return data ?? [];
}

/** The clients of these agencies that the signed-in user may read. */
export async function fetchAgencyClientIds(
  agencyIds: Array<string>,
): Promise<Array<string>> {
  if (agencyIds.length === 0) {
    return [];
  }
  const { data, error } = await supabase
    .from("clients")
    .select("id")
    .in("agency_id", agencyIds);
  if (error) {
    throw error;
  }
  return data.map((client) => client.id);
}
