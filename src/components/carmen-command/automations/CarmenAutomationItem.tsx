import { AlertTriangle, Pencil, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { CarmenAutomationRow } from "./carmenAutomationRows";

/** One Carmen automation: switch, keywords, pinned connections and edit. */
export function CarmenAutomationItem({
  automation,
  toggling,
  onToggle,
  onEdit,
}: {
  automation: CarmenAutomationRow;
  toggling: boolean;
  onToggle: (active: boolean) => void;
  onEdit: () => void;
}) {
  return (
    <li
      className={cn(
        "rounded-lg border p-3 space-y-2 transition-opacity",
        !automation.active && "opacity-70",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0 space-y-0.5">
          <p className="text-sm font-semibold truncate">{automation.name}</p>
          {automation.description && (
            <p className="text-xs text-muted-foreground line-clamp-2">
              {automation.description}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-muted-foreground">
            {automation.active ? "פעיל" : "מושהה"}
          </span>
          <Switch
            checked={automation.active}
            disabled={toggling}
            onCheckedChange={onToggle}
            aria-label={`הפעלה של ${automation.name}`}
          />
        </div>
      </div>

      <KeywordBadges keywords={automation.keywords} />

      <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Smartphone className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        <span className="break-words">
          {automation.connections.length > 0
            ? automation.connections.join(" · ")
            : "לא מוצמדת לחיבור WhatsApp מסוים"}
        </span>
      </div>

      {!automation.hasCarmenTrigger && (
        <div className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span>
            הטריגר עדיין לא הוגדר בפלוו — כרמן לא תגיב דרך האוטומציה הזו עד
            שתבחרו טריגר &quot;שיחת כרמן ב-WhatsApp&quot; ותשמרו.
          </span>
        </div>
      )}

      <div className="flex justify-end">
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 text-xs"
          onClick={onEdit}
        >
          <Pencil className="h-3 w-3 ml-1" />
          ערוך
        </Button>
      </div>
    </li>
  );
}

/** The trigger keywords, or "not set". */
function KeywordBadges({ keywords }: { keywords: Array<string> }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-muted-foreground">מילות הפעלה:</span>
      {keywords.length > 0 ? (
        keywords.map((keyword) => (
          <Badge
            key={keyword}
            variant="outline"
            className="text-[11px] font-normal"
          >
            {keyword}
          </Badge>
        ))
      ) : (
        <span className="text-muted-foreground">לא הוגדרו</span>
      )}
    </div>
  );
}
