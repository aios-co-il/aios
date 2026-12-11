import { Eye, MousePointerClick } from "lucide-react";
import type { KeywordColumnProps } from "./seoKeyword";

/** The header row, matching the columns {@link KeywordRow} renders. */
export function KeywordTableHead({
  show3Month,
  showYearly,
  showPrevMonth,
  showGsc,
}: KeywordColumnProps) {
  return (
    <thead>
      <tr className="border-b bg-muted/50">
        <th className="text-right p-3 font-medium">ביטוי</th>
        <th className="text-center p-3 font-medium">מיקום</th>
        {showPrevMonth && (
          <th className="text-center p-3 font-medium">שינוי חודשי</th>
        )}
        {show3Month && (
          <th className="text-center p-3 font-medium hidden lg:table-cell">
            שינוי 3 חודשים
          </th>
        )}
        {showYearly && (
          <th className="text-center p-3 font-medium hidden lg:table-cell">
            שינוי שנתי
          </th>
        )}
        {showGsc && (
          <>
            <th className="text-center p-3 font-medium text-xs">
              <div className="flex items-center justify-center gap-1">
                <MousePointerClick className="h-3 w-3" />
                קליקים
              </div>
            </th>
            <th className="text-center p-3 font-medium text-xs hidden md:table-cell">
              <div className="flex items-center justify-center gap-1">
                <Eye className="h-3 w-3" />
                חשיפות
              </div>
            </th>
            <th className="text-center p-3 font-medium text-xs hidden sm:table-cell">
              CTR
            </th>
          </>
        )}
        <th className="text-center p-3 font-medium hidden md:table-cell">
          תנועה
        </th>
        <th className="text-center p-3 font-medium hidden md:table-cell">
          נפח חיפוש
        </th>
        <th className="text-right p-3 font-medium hidden lg:table-cell">URL</th>
      </tr>
    </thead>
  );
}
