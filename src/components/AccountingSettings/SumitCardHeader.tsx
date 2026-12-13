import { CheckCircle2, Link as LinkIcon, XCircle } from "lucide-react";
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Card title with whether the Sumit integration is active. */
export function SumitCardHeader({ isActive }: { isActive: boolean }) {
  return (
    <CardHeader>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <LinkIcon className="h-6 w-6" />
          <div>
            <CardTitle>Sumit - מערכת לניהול חשבונות</CardTitle>
            <CardDescription>
              סנכרון אוטומטי של לקוחות וחשבוניות
            </CardDescription>
          </div>
        </div>
        {isActive ? (
          <div className="flex items-center gap-2 text-green-600">
            <CheckCircle2 className="h-5 w-5" />
            <span className="text-sm font-medium">מחובר</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-muted-foreground">
            <XCircle className="h-5 w-5" />
            <span className="text-sm font-medium">לא מחובר</span>
          </div>
        )}
      </div>
    </CardHeader>
  );
}
