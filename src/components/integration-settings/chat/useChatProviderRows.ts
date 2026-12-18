import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";

type PersonalType = "green_api" | "manus_wa";
export type MaybeId = string | null | undefined;

/** Read the tenant's organization-level ManyChat row. */
async function fetchManyChat(tenantId: MaybeId) {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
    .filter("tenant_id", "eq", tenantId)
    .eq("integration_type", "manychat")
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data;
}

/** Read the user's own row of a personal provider; null before the user is known. */
async function fetchPersonal(
  tenantId: MaybeId,
  userId: MaybeId,
  type: PersonalType,
) {
  if (!userId) {
    return null;
  }
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
    .filter("tenant_id", "eq", tenantId)
    .eq("user_id", userId)
    .eq("integration_type", type)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data;
}

/** Read the tenant's first Meta WhatsApp row. */
async function fetchMetaWhatsApp(tenantId: MaybeId) {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("id,user_id,display_name,is_active,settings")
    .filter("tenant_id", "eq", tenantId)
    .eq("integration_type", "meta_whatsapp")
    .order("created_at")
    .limit(1);
  if (error) {
    throw error;
  }
  return data?.[0] || null;
}

/** The integration row of each chat provider the page shows. */
export function useChatProviderRows(tenantId: MaybeId, userId: MaybeId) {
  const personalEnabled = !!tenantId && !!userId;
  const { data: manychat } = useQuery({
    queryKey: ["integration-manychat", tenantId],
    queryFn: () => fetchManyChat(tenantId),
    enabled: !!tenantId,
  });
  const { data: greenApi } = useQuery({
    queryKey: ["integration-green-api", tenantId, userId],
    queryFn: () => fetchPersonal(tenantId, userId, "green_api"),
    enabled: personalEnabled,
  });
  const { data: manusWa } = useQuery({
    queryKey: ["integration-manus-wa", tenantId, userId],
    queryFn: () => fetchPersonal(tenantId, userId, "manus_wa"),
    enabled: personalEnabled,
  });
  const { data: metaWhatsApp } = useQuery({
    queryKey: ["integration-meta-whatsapp", tenantId],
    queryFn: () => fetchMetaWhatsApp(tenantId),
    enabled: !!tenantId,
  });
  return { manychat, greenApi, manusWa, metaWhatsApp };
}

export type ChatProviderRows = ReturnType<typeof useChatProviderRows>;
