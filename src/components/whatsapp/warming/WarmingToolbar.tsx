import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type WarmLine, errorText, invokeWarm } from "./warmApi";

type Props = WarmLine & { refreshing: boolean; onRefresh: () => void };

/** Creates or checks the opt-in template, and reloads the campaign list. */
export function WarmingToolbar({
  tenantId,
  integrationId,
  refreshing,
  onRefresh,
}: Props) {
  const ensureTemplateMutation = useMutation({
    mutationFn: async () =>
      invokeWarm({
        action: "ensure_optin_template",
        tenant_id: tenantId,
        integration_id: integrationId,
      }),
    onSuccess: (data) => toast.success(data.note || "תבנית מוכנה"),
    onError: (e) => toast.error(errorText(e, "יצירת תבנית נכשלה")),
  });

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={() => ensureTemplateMutation.mutate()}
        disabled={ensureTemplateMutation.isPending}
      >
        {ensureTemplateMutation.isPending ? (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        ) : null}
        צור/בדוק תבנית אישור
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={onRefresh}
        disabled={refreshing}
      >
        <RefreshCw
          className={`ml-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
        />
        רענן קמפיינים
      </Button>
    </div>
  );
}
