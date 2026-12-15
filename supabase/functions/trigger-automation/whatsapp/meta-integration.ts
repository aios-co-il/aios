/**
 * The active Meta WhatsApp connection a step sends through: the one the step
 * names, else the tenant's first. A connection of another tenant must be
 * shared with this one (`tenant_can_use_integration`).
 */
export async function resolveMetaIntegration(
  supabase: any,
  config: any,
  tenantId: string,
) {
  const integrationId =
    config.meta_whatsapp_integration_id || config.integration_id || null;
  let integrationQuery = supabase
    .from("tenant_integrations")
    .select("id, tenant_id, user_id, display_name, settings, instance_id")
    .eq("integration_type", "meta_whatsapp")
    .eq("is_active", true);
  if (integrationId) {
    integrationQuery = integrationQuery.eq("id", integrationId);
  } else {
    integrationQuery = integrationQuery.eq("tenant_id", tenantId);
  }
  const { data: integrations, error: integrationError } = await integrationQuery
    .order("created_at")
    .limit(1);
  if (integrationError) {
    throw integrationError;
  }
  const integration = integrations?.[0];
  if (!integration) {
    throw new Error("לא נמצא חיבור Meta WhatsApp פעיל");
  }
  if (integration.tenant_id !== tenantId) {
    const { data: canUse, error: accessError } = await supabase.rpc(
      "tenant_can_use_integration",
      {
        p_tenant_id: tenantId,
        p_integration_id: integration.id,
      },
    );
    if (accessError) {
      throw accessError;
    }
    if (canUse !== true) {
      throw new Error("חיבור Meta WhatsApp לא שותף עם הארגון הזה");
    }
  }
  return integration;
}

/**
 * The user a Meta send is recorded under: the connection's owner when it
 * belongs to this tenant, else the tenant's first member.
 */
export async function resolveMetaSenderUserId(
  supabase: any,
  integration: any,
  tenantId: string,
): Promise<string> {
  let senderUserId =
    integration.tenant_id === tenantId
      ? (integration.user_id as string | null)
      : null;
  if (!senderUserId) {
    const { data: owner } = await supabase
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .limit(1)
      .maybeSingle();
    senderUserId = owner?.user_id ?? null;
  }
  if (!senderUserId) {
    throw new Error("לא נמצא משתמש לשיוך שליחת Meta WhatsApp");
  }
  return senderUserId;
}
