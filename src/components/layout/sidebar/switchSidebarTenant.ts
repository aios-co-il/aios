import { supabase } from "@/integrations/supabase/client";
import { isCarmenAppWebView } from "@/lib/carmenAppWebView";

/** Make another organization active and reload on the same module there. */
export async function switchSidebarTenant(userId: string, tenantId: string) {
  try {
    const { data: newTenant } = await supabase
      .from("tenants")
      .select("slug")
      .eq("id", tenantId)
      .single();
    // The Carmen Android app's web view switches by URL only, never the website's organization.
    if (!isCarmenAppWebView()) {
      await supabase.from("user_active_tenant").upsert(
        {
          user_id: userId,
          tenant_id: tenantId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
    }
    if (newTenant?.slug) {
      const pathMatch = window.location.pathname.match(/^\/t\/[^/]+\/(.+)$/);
      const currentModule = pathMatch ? pathMatch[1] : "dashboard";
      window.location.href = `/t/${newTenant.slug}/${currentModule}`;
    } else {
      window.location.href = "/";
    }
  } catch (error) {
    console.error("Error changing tenant:", error);
  }
}
