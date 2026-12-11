import type { ManusGroupsSyncInfo } from "@/lib/carmenManusGroups";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** How group answers work, and the missing-key warning when the sync was partial. */
export function ManusGroupsHelp({
  manusSyncInfo,
}: {
  manusSyncInfo: ManusGroupsSyncInfo | undefined;
}) {
  return (
    <Alert className="text-right" dir="rtl">
      <AlertDescription className="text-xs space-y-1">
        <p>
          <strong>איך זה עובד:</strong> כרמן מגיבה בקבוצה רק אם (א) הקבוצה
          מורשית כאן, (ב) מישהו פונה לה ישירות («כרמן…» אם המתג למטה פעיל),
          ו-(ג) השולח מזוהה ומורשה.
        </p>
        <p>
          <strong>רשימה ידנית:</strong> סמן קבוצות Manus — רק בהן כרמן תענה.
        </p>
        <p>
          <strong>כל קבוצות Manus:</strong> כל קבוצה שכרמן חברה בה ב-Manus — בלי
          לסמן אחת־אחת.
        </p>
        <p className="text-muted-foreground">
          לא מוצגות קבוצות Green API (הטלפון שלך לצ׳אט/דיוור) — רק Manus של
          כרמן.
        </p>
        {(manusSyncInfo?.via?.includes("traffic") ||
          (manusSyncInfo?.warning &&
            !manusSyncInfo?.via?.includes("api_key"))) && (
          <p className="text-amber-700 dark:text-amber-400">
            לסנכרון מלא מהאינסטנס נדרש X-Api-Key של Manus על החיבור. ב-Staging
            החיבור מדומה — אם הרשימה חלקית, רענן אחרי זריעת Gateway.
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}
