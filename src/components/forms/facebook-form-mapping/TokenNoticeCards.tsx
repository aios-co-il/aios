import type { ReactNode } from "react";
import { AlertCircle, ListTree } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** The section card with only a notice in it. */
function NoticeCard({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ListTree className="h-5 w-5" />
          מיפוי טפסי לידים
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Shown while there is no access token (or the shared one still loads). */
export function NoTokenCard({ shared }: { shared: boolean }) {
  return (
    <NoticeCard>
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          {shared
            ? "טוען נתוני חיבור משותף..."
            : "יש להזין Access Token קודם כדי לטעון את הטפסים"}
        </AlertDescription>
      </Alert>
    </NoticeCard>
  );
}

/** Shown when Facebook says the token expired. */
export function TokenExpiredCard({ shared }: { shared: boolean }) {
  return (
    <NoticeCard>
      <Alert className="border-amber-200 bg-amber-50">
        <AlertCircle className="h-4 w-4 text-amber-600" />
        <AlertTitle className="text-amber-800">
          הטוקן של פייסבוק פג תוקף
        </AlertTitle>
        <AlertDescription className="text-amber-700">
          {shared
            ? "יש להתחבר מחדש לפייסבוק מהארגון המקורי שממנו שותף החיבור."
            : 'לחץ על "התחבר מחדש" למעלה כדי לחדש את החיבור לפייסבוק.'}
        </AlertDescription>
      </Alert>
    </NoticeCard>
  );
}
