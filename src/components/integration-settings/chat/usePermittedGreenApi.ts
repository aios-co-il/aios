import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MaybeId } from "./useChatProviderRows";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";

/** Green API rows other users shared with this user, each with its owner's profile. */
async function fetchPermittedGreenApi(userId: string) {
  const { data: permissions, error: permError } = await supabase
    .from("integration_user_permissions")
    .select("integration_id")
    .eq("user_id", userId);
  if (permError) {
    console.error("Error fetching permissions:", permError);
    return [];
  }
  if (!permissions?.length) {
    return [];
  }
  const { data: integrations, error: intError } = await supabase
    .from("tenant_integrations")
    .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
    .in(
      "id",
      permissions.map((p) => p.integration_id),
    )
    .eq("integration_type", "green_api");
  if (intError) {
    console.error("Error fetching permitted integrations:", intError);
    return [];
  }
  if (!integrations?.length) {
    return [];
  }
  const ownerIds = [
    ...new Set(
      integrations
        .map((i) => i.user_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (ownerIds.length === 0) {
    return integrations.map((i) => ({ ...i, owner_profile: null }));
  }
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", ownerIds);
  const profileMap = new Map((profiles || []).map((p) => [p.id, p]));
  return integrations.map((i) => ({
    ...i,
    owner_profile: i.user_id ? profileMap.get(i.user_id) : null,
  }));
}

/** The Green API integrations shared with the current user. */
export function usePermittedGreenApi(tenantId: MaybeId, userId: MaybeId) {
  const { data = [] } = useQuery({
    queryKey: ["permitted-green-api-integrations", tenantId, userId],
    queryFn: async () =>
      tenantId && userId ? fetchPermittedGreenApi(userId) : [],
    enabled: !!tenantId && !!userId,
  });
  return data;
}

export type PermittedGreenApi = ReturnType<typeof usePermittedGreenApi>;
