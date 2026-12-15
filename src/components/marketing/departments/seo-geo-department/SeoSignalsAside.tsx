import { BookOpen, Gauge, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { IntakeResearch } from "./seoItem";

/** The live data sources Carmen plans from, and the intake research. */
export function SeoSignalsAside({
  signals,
  intakeResearch,
}: {
  signals: { reports: number; keywords: number; projects: number } | undefined;
  intakeResearch: IntakeResearch | null;
}) {
  return (
    <aside className="shrink-0 border-t bg-card/80 xl:flex xl:min-h-0 xl:flex-col xl:border-t-0 xl:border-r">
      <div className="border-b p-3 sm:p-4">
        <h3 className="text-sm font-bold">מקורות מידע חיים</h3>
        <p className="text-[11px] text-muted-foreground">
          כרמן מסמנת כשאין נתון ולא ממציאה
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-3 sm:p-4 xl:grid-cols-1">
        <Signal
          icon={Gauge}
          label="דוחות Ahrefs"
          value={signals?.reports ?? 0}
        />
        <Signal
          icon={Search}
          label="ביטויים במעקב"
          value={signals?.keywords ?? 0}
        />
        <Signal
          icon={BookOpen}
          label="פרויקטי דירוג"
          value={signals?.projects ?? 0}
        />
      </div>
      <div className="space-y-3 px-3 pb-4 sm:px-4">
        {intakeResearch &&
          (intakeResearch.competitors.length > 0 ||
            intakeResearch.keywordSeeds.length > 0) && (
            <Card className="p-3">
              <div className="text-xs font-bold text-emerald-800">
                מחקר intake
              </div>
              {intakeResearch.keywordSeeds.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {intakeResearch.keywordSeeds.slice(0, 8).map((k) => (
                    <Badge key={k} variant="secondary" className="text-[10px]">
                      {k}
                    </Badge>
                  ))}
                </div>
              )}
              {intakeResearch.competitors.length > 0 && (
                <p className="mt-2 text-[10px] text-muted-foreground">
                  מתחרים: {intakeResearch.competitors.slice(0, 4).join(", ")}
                </p>
              )}
            </Card>
          )}
        <Card className="p-3 text-[11px] leading-relaxed text-muted-foreground">
          GEO הוא חלק מהתוכנית: שאלות שמנועי AI צריכים לענות עליהן, ישויות מותג,
          מקורות סמכות ו-Schema מומלץ.
        </Card>
      </div>
    </aside>
  );
}

/** One data-source count. */
function Signal({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Search;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-background p-3">
      <Icon className="h-4 w-4 text-emerald-600" />
      <div className="flex-1 text-xs">{label}</div>
      <div className="text-lg font-black">{value}</div>
    </div>
  );
}
