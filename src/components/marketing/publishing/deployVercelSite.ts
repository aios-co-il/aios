import { supabase } from "@/integrations/supabase/client";

/** Creates (or redeploys) the tenant's Vercel site with this name; throws the server's detail on failure. */
export async function deployVercelSite(
  tenantId: string,
  name: string,
  failureMessage: string,
) {
  const { data, error } = await supabase.functions.invoke(
    "domain-connections",
    { body: { tenant_id: tenantId, action: "create_site", name } },
  );
  if (error) {
    throw error;
  }
  if (!data?.success) {
    throw new Error(data?.detail || data?.error || failureMessage);
  }
  return data;
}
