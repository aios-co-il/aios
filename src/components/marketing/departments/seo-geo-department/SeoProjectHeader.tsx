import { Search, WandSparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** The open plan's title and the button that asks Carmen to build it. */
export function SeoProjectHeader({
  title,
  onOpenAi,
}: {
  title: string | null;
  onOpenAi: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-b bg-card/60 px-3 py-3 sm:flex-row sm:items-center sm:px-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white">
          <Search className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold">{title}</h2>
          <p className="text-[11px] text-muted-foreground">
            SEO / GEO — ביטויים, גאנט, פרסום
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="shrink-0">
          Skin: seo
        </Badge>
        <Button
          size="sm"
          className="w-full gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 sm:w-auto"
          onClick={onOpenAi}
        >
          <WandSparkles className="h-3.5 w-3.5" />
          כרמן תבנה הכול
        </Button>
      </div>
    </div>
  );
}
