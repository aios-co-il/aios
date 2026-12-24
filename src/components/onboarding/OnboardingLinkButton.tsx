import { useState } from "react";
import { Loader2, MessageCircleQuestion } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { onboardingLinkErrorText } from "@/lib/onboardingLinkError";
import { onboardingUrl } from "@/lib/onboardingUrl";
import type { CrmContact } from "@/lib/sendCrmWhatsapp";
import { OnboardingSendDialog } from "./OnboardingSendDialog";

type Target = { clientId: string } | { leadId: string };

/** What onboarding-link returns: the raw token once, and the card the answers will land on. */
type LinkResponse = { token?: string; target?: CrmContact };

/**
 * "שלח אונבורדינג" on a client's or lead's card (David, 23.12): makes a personal onboarding link
 * (30 days) and opens a draft to send it on WhatsApp or copy it. The answers land on the card,
 * and a lead that already became a client gets the client's link.
 */
export function OnboardingLinkButton(props: Target) {
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<{ url: string; contact: CrmContact } | null>(
    null,
  );

  async function createLink() {
    setBusy(true);
    try {
      const body =
        "clientId" in props
          ? { client_id: props.clientId }
          : { lead_id: props.leadId };
      const { data, error } = await supabase.functions.invoke<LinkResponse>(
        "onboarding-link",
        { body },
      );
      if (error || !data?.token) {
        toast.error(await onboardingLinkErrorText(error));
        return;
      }
      const fallback: CrmContact =
        "clientId" in props
          ? { kind: "client", id: props.clientId }
          : { kind: "lead", id: props.leadId };
      setLink({
        url: onboardingUrl(data.token),
        contact: data.target ?? fallback,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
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
        שלח אונבורדינג
      </Button>
      {link && (
        <OnboardingSendDialog
          url={link.url}
          contact={link.contact}
          onClose={() => setLink(null)}
        />
      )}
    </>
  );
}
