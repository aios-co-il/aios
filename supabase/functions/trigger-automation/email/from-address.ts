export async function resolveAutomationEmailFrom(
  supabase: any,
  config: any,
  tenantId: string,
): Promise<{ fromEmail: string; fromName: string | null }> {
  let domainRow: any = null;
  if (config?.sender_domain_id) {
    const { data } = await supabase
      .from("broadcast_email_domains")
      .select("domain, default_local, from_name, is_default")
      .eq("id", config.sender_domain_id)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    domainRow = data;
  }
  if (!domainRow) {
    const { data } = await supabase
      .from("broadcast_email_domains")
      .select("domain, default_local, from_name, is_default")
      .eq("tenant_id", tenantId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    domainRow = data;
  }
  if (!domainRow?.domain) {
    throw new Error(
      "לא הוגדר דומיין שליחה מאומת לארגון. הוסף דומיין בדיוור → הגדרות שולח.",
    );
  }

  let domainName = String(domainRow.domain || "")
    .trim()
    .toLowerCase();
  let defaultLocal = String(domainRow.default_local || "noreply")
    .trim()
    .toLowerCase();
  const looksLikeVerifiedDomain = (value: string) =>
    /\.(co\.il|org\.il|ac\.il|gov\.il|com|net|org|io|co)$/i.test(value);
  if (
    looksLikeVerifiedDomain(defaultLocal) &&
    !looksLikeVerifiedDomain(domainName)
  ) {
    const swappedLocal = domainName || "noreply";
    domainName = defaultLocal;
    defaultLocal = swappedLocal;
  }

  const fromMode = config?.from_mode || "default";
  const localPart =
    fromMode === "custom"
      ? String(config?.from_local || defaultLocal || "noreply").trim()
      : String(defaultLocal || "noreply").trim();
  const fromEmail = `${localPart}@${domainName}`;
  const fromName =
    fromMode === "custom"
      ? String(config?.from_name || "").trim() || domainRow.from_name || null
      : domainRow.from_name || null;

  return { fromEmail, fromName };
}
