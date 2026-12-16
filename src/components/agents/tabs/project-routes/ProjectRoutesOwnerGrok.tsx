import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { GrokWebhookFields, type GrokWebhookForm } from "./GrokWebhookFields";
import { showWriteFailure } from "./showWriteFailure";
import { useSaveOwnerGrokSettings } from "./useProjectGrokSettings";

const EMPTY: GrokWebhookForm = {
  grok_webhook_url: "",
  grok_webhook_auth: "",
  grok_webhook_signature_header: "",
  grok_webhook_secret: "",
};

/** Owner default Grok webhook for גרוק/grok on private WhatsApp. */
export function ProjectRoutesOwnerGrok({ tenantId }: { tenantId: string }) {
  const save = useSaveOwnerGrokSettings(tenantId);
  const row = useQuery({
    queryKey: ["carmen-owner-grok", tenantId],
    queryFn: async () => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        throw new Error("לא מחובר");
      }
      const { data, error } = await supabase
        .from("carmen_user_choices")
        .select(
          "grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header, grok_webhook_secret_last4",
        )
        .eq("tenant_id", tenantId)
        .eq("user_id", user.user.id)
        .maybeSingle();
      if (error) {
        throw error;
      }
      return data;
    },
  });
  const [form, setForm] = useState<GrokWebhookForm>(EMPTY);

  useEffect(() => {
    if (!row.data) {
      return;
    }
    setForm({
      grok_webhook_url: row.data.grok_webhook_url ?? "",
      grok_webhook_auth:
        (row.data.grok_webhook_auth as GrokWebhookForm["grok_webhook_auth"]) ??
        "",
      grok_webhook_signature_header:
        row.data.grok_webhook_signature_header ?? "",
      grok_webhook_secret: "",
    });
  }, [row.data]);

  return (
    <div className="space-y-2">
      <div className="text-xs text-muted-foreground">
        הודעה פרטית שמתחילה ב־גרוק או grok נשלחת לכאן (אם הוגדר), במקום
        ל־GROK_BOT המשותף.
      </div>
      <GrokWebhookFields
        idPrefix="owner"
        form={form}
        secretLast4={row.data?.grok_webhook_secret_last4 ?? null}
        onChange={setForm}
      />
      <Button
        size="sm"
        disabled={save.isPending}
        onClick={() =>
          save.mutate(form, {
            onSuccess: () => {
              toast.success("ברירת המחדל של Grok נשמרה");
              row.refetch();
              setForm((prev) => ({ ...prev, grok_webhook_secret: "" }));
            },
            onError: showWriteFailure,
          })
        }
      >
        שמירת ברירת מחדל Grok
      </Button>
    </div>
  );
}
