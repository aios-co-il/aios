import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Starts the Google Search Console OAuth flow in a popup. */
export function useGscConnect(tenantId: string, domain?: string) {
  return useMutation({
    mutationFn: async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Not authenticated");
      }
      const response = await supabase.functions.invoke(
        "google-search-console-auth?action=authorize",
        {
          body: {
            tenantId,
            userId: session.user.id,
            siteUrl: domain || "",
          },
          headers: { Authorization: `Bearer ${session.access_token}` },
        },
      );
      if (response.error) {
        throw response.error;
      }
      return response.data;
    },
    onSuccess: (data) => {
      if (data?.authUrl) {
        window.open(data.authUrl, "_blank", "width=600,height=700");
      }
    },
    onError: (error) => {
      toast.error("שגיאה בחיבור ל-Google Search Console");
      console.error(error);
    },
  });
}
