import { useEffect, useState } from "react";
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { formatDateTime } from "@/lib/formatDateTime";
import {
  fetchImportSetting,
  saveImportSetting,
} from "./gmailInvoiceImportSetting";

const DEFAULT_LABEL = "חשבוניות";

/**
 * Turns the daily import of supplier invoices from the user's own Gmail label
 * on or off, and shows how the last run went. The run itself is the
 * gmail-invoice-import function.
 */
export function GmailInvoiceImportCard() {
  const { userId } = useCurrentUser();
  const { tenantId } = useCurrentTenant();
  const queryClient = useQueryClient();
  const queryKey = ["gmail-invoice-import", userId];
  const { data: setting, isLoading } = useQuery({
    queryKey,
    queryFn: userId ? () => fetchImportSetting(userId) : skipToken,
  });
  const [labelName, setLabelName] = useState(DEFAULT_LABEL);

  useEffect(() => {
    setLabelName(setting?.label_name ?? DEFAULT_LABEL);
  }, [setting?.label_name]);

  const save = useMutation({
    mutationFn: (values: { enabled: boolean; label_name: string }) => {
      if (!userId || !tenantId) {
        throw new Error("אין משתמש או ארגון פעיל");
      }
      return saveImportSetting(userId, tenantId, values, !!setting);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success("הגדרת קליטת החשבוניות נשמרה");
    },
    onError: (error: Error) => {
      toast.error("שמירת ההגדרה נכשלה: " + error.message);
    },
  });

  const enabled = setting?.enabled ?? false;
  const trimmedLabel = labelName.trim();

  return (
    <Card>
      <CardHeader>
        <CardTitle>קליטה אוטומטית של חשבוניות ספקים</CardTitle>
        <CardDescription>
          פעם ביום AIOS קורא מיילים חדשים בתווית שבחרת, שומר כל חשבונית עם הקובץ
          שלה בחשבוניות הספקים, ויוצר ספק חדש כשאין התאמה. שום דבר לא נשלח
          החוצה.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="gmail-invoice-import-enabled">
                קליטה יומית פעילה
              </Label>
              <Switch
                id="gmail-invoice-import-enabled"
                checked={enabled}
                disabled={save.isPending || !trimmedLabel}
                onCheckedChange={(checked) =>
                  save.mutate({ enabled: checked, label_name: trimmedLabel })
                }
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1">
                <Label htmlFor="gmail-invoice-import-label">
                  תווית ב-Gmail
                </Label>
                <Input
                  id="gmail-invoice-import-label"
                  value={labelName}
                  onChange={(event) => setLabelName(event.target.value)}
                />
              </div>
              <Button
                variant="outline"
                disabled={
                  save.isPending ||
                  !trimmedLabel ||
                  trimmedLabel === (setting?.label_name ?? DEFAULT_LABEL)
                }
                onClick={() =>
                  save.mutate({ enabled, label_name: trimmedLabel })
                }
              >
                שמור תווית
              </Button>
            </div>
            {setting?.last_run_at && (
              <p className="text-sm text-muted-foreground">
                ריצה אחרונה: {formatDateTime(setting.last_run_at)}
                {setting.last_imported_count !== null &&
                  ` · נקלטו ${setting.last_imported_count} חשבוניות`}
              </p>
            )}
            {setting?.last_error && (
              <p className="text-sm text-destructive whitespace-pre-line">
                {setting.last_error}
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
