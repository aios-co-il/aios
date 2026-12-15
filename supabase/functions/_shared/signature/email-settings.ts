import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import type { SignatureEmailSettings } from "../signature-email-template.ts";
import { safeLogoUrl } from "./email-html.ts";

/** The tenant's saved signature email settings, or none. */
export async function loadSignatureEmailSettings(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<SignatureEmailSettings> {
  const { data } = await supabase
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", "signature_email")
    .maybeSingle();
  const value = data?.setting_value;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as SignatureEmailSettings;
}

/**
 * The logo for a signing email: the one passed in, else the saved signature
 * logo, else the tenant brand logo. null or "" sends no logo.
 */
export async function resolveSignatureEmailLogo(
  supabase: SupabaseClient,
  tenantId: string,
  logoUrl?: string | null,
): Promise<string | null> {
  if (logoUrl === null || logoUrl === "") {
    return null;
  }
  if (logoUrl) {
    return safeLogoUrl(logoUrl);
  }
  const saved = await loadSignatureEmailSettings(supabase, tenantId);
  if (saved.logoUrl) {
    return safeLogoUrl(saved.logoUrl);
  }
  const { data } = await supabase
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", "branding")
    .maybeSingle();
  const stored = (data?.setting_value as { logoUrl?: string } | null)?.logoUrl;
  return safeLogoUrl(stored);
}

/** The tenant's owner (or first admin, else first member) for automated documents. */
export async function resolveTenantOwnerId(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string> {
  const { data: role } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in("role", ["owner", "super_admin", "agency_owner"])
    .limit(1)
    .maybeSingle();
  if (role?.user_id) {
    return role.user_id;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("tenant_id", tenantId)
    .limit(1)
    .maybeSingle();
  if (!profile?.id) {
    throw new Error("לא נמצא משתמש ליצירת מסמך חתימה");
  }
  return profile.id;
}
