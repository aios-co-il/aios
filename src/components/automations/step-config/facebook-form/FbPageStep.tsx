import { useMemo } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { FacebookPage } from "../../facebookFormTypes";
import { FbStepLabel, FbStepLoading } from "./FbStepLabel";

/** Step 2: a searchable list of the connection's pages. */
export function FbPageStep({
  pages,
  isLoading,
  value,
  onChange,
  query,
  onQueryChange,
}: {
  pages: Array<FacebookPage> | undefined;
  isLoading: boolean;
  value: string;
  onChange: (pageId: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
}) {
  const filteredPages = useMemo(() => {
    if (!pages || pages.length === 0) {
      return [];
    }
    if (!query.trim()) {
      return pages;
    }
    const q = query.trim().toLowerCase();
    return pages.filter((p) => p.name.toLowerCase().includes(q));
  }, [pages, query]);

  return (
    <div className="space-y-2">
      <FbStepLabel step={2} text="דף פייסבוק" />
      {isLoading ? (
        <FbStepLoading />
      ) : pages && pages.length > 0 ? (
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="חפש עמוד לפי שם..."
              className="text-right pr-9"
            />
          </div>
          <ScrollArea className="h-[200px] rounded-md border">
            <div className="p-1">
              {filteredPages.length > 0 ? (
                filteredPages.map((page) => (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => onChange(page.id)}
                    className={`w-full text-right px-3 py-2 rounded-md text-sm transition-colors ${
                      value === page.id
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-muted"
                    }`}
                  >
                    {page.name}
                  </button>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  לא נמצאו עמודים תואמים
                </p>
              )}
            </div>
          </ScrollArea>
          {pages.length > 5 && (
            <p className="text-xs text-muted-foreground text-right">
              {filteredPages.length} מתוך {pages.length} עמודים
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-right">
          לא נמצאו דפים. בדוק את ההרשאות של חיבור הפייסבוק.
        </p>
      )}
    </div>
  );
}
