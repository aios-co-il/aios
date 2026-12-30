import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type OrgKeySource = "aios" | "org";

export function orgKeySourceKey(tenantId: string) {
  return ["org-key-source", tenantId];
}

/**
 * Whose AI keys the org runs on (`org_ai_keys`), read on the server by
 * supabase/functions/_shared/org-keys/key-source.ts. Null: nobody chose yet.
 */
export async function readOrgKeySource(
  tenantId: string,
): Promise<OrgKeySource | null> {
  const { data, error } = await supabase
    .from("org_ai_keys")
    .select("key_source")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  const source = data?.key_source;
  return source === "aios" || source === "org" ? source : null;
}

export function useOrgKeySource(tenantId: string) {
  return useQuery({
    queryKey: orgKeySourceKey(tenantId),
    queryFn: () => readOrgKeySource(tenantId),
  });
}
