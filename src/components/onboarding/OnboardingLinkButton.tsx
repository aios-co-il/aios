import { useState } from "react";
import { Loader2, MessageCircleQuestion } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { onboardingUrl } from "@/lib/onboardingUrl";

type Target = { clientId: string } | { leadId: string };

/**
 * Creates an onboarding chat link with Lilo for a client or lead and copies it. Each press makes a
 * new link (30 days); the answers land on this card when the owner finishes.
 */
export function OnboardingLinkButton(props: Target) {
  const [busy, setBusy] = useState(false);

  async function createLink() {
    setBusy(true);
    try {
      const body =
        "clientId" in props
          ? { client_id: props.clientId }
          : { lead_id: props.leadId };
      const { data, error } = await supabase.functions.invoke<{
        token?: string;
      }>("onboarding-link", { body });
      if (error || !data?.token) {
        toast.error("לא הצלחנו ליצור קישור אונבורדינג");
        return;
      }
      const url = onboardingUrl(data.token);
      await navigator.clipboard.writeText(url).catch(() => undefined);
      toast.success("קישור האונבורדינג הועתק", { description: url });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={createLink}
      disabled={busy}
      className="gap-2 shrink-0"
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <MessageCircleQuestion className="h-4 w-4" />
      )}
      קישור אונבורדינג
    </Button>
  );
}
