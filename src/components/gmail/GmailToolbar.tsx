import { RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GmailDateNav } from "./GmailDateNav";
import type { GmailCategory } from "./gmailTypes";
import type { Inbox } from "./useInbox";

/** Search, date navigation, refresh and the category filter above the inbox. */
export function GmailToolbar({
  inbox,
  categories,
}: {
  inbox: Inbox;
  categories: Array<GmailCategory>;
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className="relative flex-1 min-w-[180px] max-w-sm">
        <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="חיפוש..."
          value={inbox.searchQuery}
          onChange={(e) => inbox.setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              inbox.submitSearch();
            }
          }}
          className="pr-9 h-9"
        />
      </div>

      <GmailDateNav inbox={inbox} />

      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9"
        onClick={() => inbox.refetch()}
        disabled={inbox.isLoading}
      >
        <RefreshCw
          className={`h-4 w-4 ${inbox.isLoading ? "animate-spin" : ""}`}
        />
      </Button>

      <div className="flex gap-1 flex-wrap">
        <Button
          variant={inbox.categoryId === null ? "default" : "outline"}
          size="sm"
          className="h-8 text-xs"
          onClick={() => inbox.setCategoryId(null)}
        >
          הכל
        </Button>
        {categories.map((cat) => (
          <Button
            key={cat.id}
            variant={inbox.categoryId === cat.id ? "default" : "outline"}
            size="sm"
            className="h-8 text-xs gap-1"
            onClick={() =>
              inbox.setCategoryId(cat.id === inbox.categoryId ? null : cat.id)
            }
          >
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: cat.color }}
            />
            {cat.name}
          </Button>
        ))}
      </div>
    </div>
  );
}
