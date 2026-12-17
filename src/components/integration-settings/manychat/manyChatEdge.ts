import { parseManyChatTags } from "@/lib/manychatTags";
import { supabase } from "@/integrations/supabase/client";

/** The signed-in user's access token, or null when signed out. */
export async function getAccessToken() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

/** Call a sync edge function as the signed-in user; throw its error or `data.error`. */
export async function invokeSyncFunction(
  name: "start-sync-job" | "stop-sync-job",
  body: Record<string, unknown>,
) {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Not authenticated");
  }
  const response = await supabase.functions.invoke(name, {
    body,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.error) {
    throw response.error;
  }
  if (response.data?.error) {
    throw new Error(response.data.error);
  }
  return response.data;
}

/** The tenant's ManyChat tags; empty when signed out. */
export async function fetchManyChatTags(
  tenantId: string,
): Promise<Array<{ id: string | number; name: string }>> {
  const token = await getAccessToken();
  if (!token) {
    return [];
  }
  const response = await supabase.functions.invoke("get-manychat-tags", {
    body: { tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.error) {
    throw response.error;
  }
  return parseManyChatTags(response.data);
}
