import { FilePlus2, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { message, type SeoItem } from "./seoItem";

/** The list of SEO/GEO plans, with the load error and the new-plan button. */
export function SeoProjectList({
  items,
  selectedId,
  isLoading,
  itemsError,
  invalidItems,
  onSelect,
  onCreate,
}: {
  items: Array<SeoItem>;
  selectedId: string | null;
  isLoading: boolean;
  itemsError: unknown;
  invalidItems: Array<string>;
  onSelect: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <aside className="shrink-0 border-b bg-card/70 xl:flex xl:min-h-0 xl:flex-col xl:border-b-0 xl:border-l">
      <div className="flex items-center justify-between border-b p-3">
        <div>
          <h2 className="text-sm font-bold">תוכניות SEO / GEO</h2>
          <p className="hidden text-[11px] text-muted-foreground sm:block">
            בריף, מחקר ותוכנית ביצוע
          </p>
        </div>
        <Button
          size="icon"
          className="h-8 w-8 shrink-0 bg-emerald-600 hover:bg-emerald-700"
          onClick={onCreate}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {(itemsError || invalidItems.length > 0) && (
        <p role="alert" className="p-3 text-xs text-destructive">
          {itemsError
            ? message(itemsError, "טעינת תוכניות SEO נכשלה")
            : `לא ניתן לטעון תוכניות SEO עם נתונים לא תקינים: ${invalidItems.join(", ")}`}
        </p>
      )}
      <ScrollArea className="max-h-44 xl:max-h-none xl:flex-1">
        <div className="flex gap-2 p-2 xl:flex-col xl:space-y-2">
          {isLoading ? (
            <Loader2 className="mx-auto mt-4 h-5 w-5 animate-spin xl:mt-8" />
          ) : items.length === 0 && !itemsError && invalidItems.length === 0 ? (
            <div className="w-full px-4 py-6 text-center text-xs text-muted-foreground xl:py-10">
              <FilePlus2 className="mx-auto mb-2 h-8 w-8 opacity-30" />
              אין תוכניות עדיין
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                onClick={() => onSelect(item.id)}
                className={cn(
                  "min-w-[200px] shrink-0 rounded-xl border p-3 text-right xl:min-w-0 xl:w-full",
                  selectedId === item.id
                    ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20"
                    : "bg-background hover:bg-muted/50",
                )}
              >
                <div className="truncate text-xs font-semibold">
                  {item.title || "ללא כותרת"}
                </div>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {item.payload?.seo_plan?.contentPlan?.length ?? 0} פריטי תוכן
                </div>
              </button>
            ))
          )}
        </div>
      </ScrollArea>
    </aside>
  );
}
