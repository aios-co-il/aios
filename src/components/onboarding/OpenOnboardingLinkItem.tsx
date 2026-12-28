import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Copy, Loader2, MessageCircleQuestion } from "lucide-react";
import { toast } from "sonner";

import { ModuleSidePanelItem } from "@/components/shared/ModuleSidePanel/ModuleSidePanelItem";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { onboardingLinkErrorText } from "@/lib/onboardingLinkError";
import { onboardingUrl } from "@/lib/onboardingUrl";

/**
 * "קישור אונבורדינג כללי" on the Leads screen (David, 23.12): a one-person onboarding link that
 * belongs to no card yet. The chat asks the visitor's name, business and phone, saves him as a
 * lead (a known phone updates its lead) and puts the answers on that card.
 */
export function OpenOnboardingLinkItem() {
  const { tenantId } = useCurrentTenant();
  const [url, setUrl] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: async (orgId: string) => {
      const { data, error } = await supabase.functions.invoke<{
        token?: string;
      }>("onboarding-link", { body: { open: true, tenant_id: orgId } });
      if (error || !data?.token) {
        throw error ?? new Error("no token");
      }
      return onboardingUrl(data.token);
    },
    onSuccess: setUrl,
    onError: async (error) => toast.error(await onboardingLinkErrorText(error)),
  });
  const busy = create.isPending;

  return (
    <>
      <ModuleSidePanelItem
        icon={busy ? Loader2 : MessageCircleQuestion}
        iconClassName={busy ? "animate-spin" : undefined}
        label="קישור אונבורדינג כללי"
        title="קישור לאדם אחד, שהאונבורדינג שומר כליד חדש"
        onClick={() => tenantId && create.mutate(tenantId)}
        disabled={busy || !tenantId}
      />
      {url && <OpenLinkDialog url={url} onClose={() => setUrl(null)} />}
    </>
  );
}

/** The new link as a message to copy and send from anywhere. */
function OpenLinkDialog({
  url,
  onClose,
}: {
  url: string;
  onClose: () => void;
}) {
  const [message, setMessage] = useState(
    `היי! כדי שנכיר את העסק ונבנה לך תוכנית, הכנו שיחת היכרות קצרה עם לילו. אפשר לענות בכתב או בהקלטה, בזמן שנוח לך:\n${url}`,
  );

  async function copy(text: string, title: string) {
    await navigator.clipboard.writeText(text).catch(() => undefined);
    toast.success(title);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>קישור אונבורדינג כללי</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          הקישור לאדם אחד. האונבורדינג ישאל את השם, שם העסק והטלפון, ישמור אותו
          כליד, והתשובות ייכנסו לכרטיס שלו.
        </p>
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={5}
        />
        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => copy(url, "הקישור הועתק")}
          >
            <Copy className="h-4 w-4" />
            העתקת קישור
          </Button>
          <Button type="button" onClick={() => copy(message, "ההודעה הועתקה")}>
            <Copy className="h-4 w-4" />
            העתקת הודעה
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
