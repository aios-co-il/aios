import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrganicKeywordRow } from "./OrganicKeywordRow";
import type { OrganicKeyword } from "./seoReportTypes";

const HEADERS = ["מיקום", "שינוי", "תנועה", "נפח חיפוש", "KD"];

/** The report's top 20 organic keywords, with a count of the rest. */
export function OrganicKeywordsTable({
  keywords,
}: {
  keywords: Array<OrganicKeyword>;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center justify-between">
          <span>מילות מפתח אורגניות</span>
          <Badge variant="outline">{keywords.length} מילים</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-right p-3 font-medium">מילת מפתח</th>
                {HEADERS.map((h) => (
                  <th key={h} className="text-center p-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keywords.slice(0, 20).map((kw, idx) => (
                <OrganicKeywordRow key={idx} kw={kw} />
              ))}
            </tbody>
          </table>
          {keywords.length > 20 && (
            <p className="text-center text-sm text-muted-foreground py-3">
              +{keywords.length - 20} מילות מפתח נוספות
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
