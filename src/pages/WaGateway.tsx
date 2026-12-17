import { useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import type { SsoResponse } from "../../supabase/functions/wa-gateway-sso/response.ts";

/**
 * Opens the WhatsApp gateway module, which runs as its own site, already
 * signed in with the current AIOS account (wa-gateway-sso).
 */
export default function WaGateway() {
  const { tenantId } = useCurrentTenant();
  const { mutate, isError } = useMutation({
    mutationFn: () => openGateway(tenantId),
    onError: (err) => {
      console.error("[wa-gateway] could not open the module", err);
    },
  });

  useEffect(() => {
    if (tenantId) {
      mutate();
    }
  }, [mutate, tenantId]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center" dir="rtl">
      {isError ? (
        <p className="text-muted-foreground">
          לא הצלחנו לפתוח את שער הווטסאפ. נסו שוב בעוד רגע.
        </p>
      ) : (
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      )}
    </div>
  );
}

/** Asks AIOS for the signed-in module address and goes there. */
async function openGateway(tenantId: string | null): Promise<void> {
  const { data, error } = await supabase.functions.invoke<SsoResponse>(
    "wa-gateway-sso",
    {
      method: "POST",
      body: tenantId ? { tenant_id: tenantId } : {},
    },
  );

  if (error) {
    throw error;
  }
  if (!data || !("url" in data)) {
    throw new Error(`wa-gateway-sso: ${data?.error ?? "empty response"}`);
  }
  window.location.assign(data.url);
}
