import { useEffect, useRef } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isCarmenAppWebView } from "@/lib/carmenAppWebView";

/** Keeps user_active_tenant aligned with the URL tenant for signed-in browsers. */
export function useSyncActiveTenantDb(
  currentTenantId: string | null,
  queryClient: QueryClient,
  setIsActiveTenantDbSynced: (synced: boolean) => void,
) {
  const lastTasksInvalidationTenantRef = useRef<string | null>(null);

  useEffect(() => {
    if (!currentTenantId) {
      setIsActiveTenantDbSynced(false);
      return;
    }
    // The Carmen Android app keeps its own organization: its web view uses the
    // URL's tenant and never moves the website's organization on other devices.
    if (isCarmenAppWebView()) {
      setIsActiveTenantDbSynced(true);
      return;
    }

    let cancelled = false;

    const sync = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (cancelled) {
        return;
      }
      if (!user) {
        setIsActiveTenantDbSynced(true);
        return;
      }

      const { error } = await (supabase as any)
        .from("user_active_tenant")
        .upsert(
          {
            user_id: user.id,
            tenant_id: currentTenantId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );

      if (cancelled) {
        return;
      }
      if (error) {
        console.error("Error updating active tenant in DB:", error);
      }
      setIsActiveTenantDbSynced(true);
      if (lastTasksInvalidationTenantRef.current !== currentTenantId) {
        lastTasksInvalidationTenantRef.current = currentTenantId;
        queryClient.invalidateQueries({ queryKey: ["tasks"] });
      }
    };

    void sync().catch((err) => {
      console.error("Error syncing tenant:", err);
      if (!cancelled) {
        setIsActiveTenantDbSynced(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void sync();
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [currentTenantId, queryClient, setIsActiveTenantDbSynced]);
}
