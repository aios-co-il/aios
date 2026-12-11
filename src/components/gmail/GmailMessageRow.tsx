import { Ban, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { CategoryMenu } from "./CategoryMenu";
import { extractName, formatTime } from "./gmailFormat";
import type { EmailMessage, GmailCategory } from "./gmailTypes";

/** What a row can ask the inbox to do with its message. */
export interface MessageRowActions {
  onToggle: () => void;
  onOpen: () => void;
  onAssignCategory: (categoryId: string) => void;
  onTrash: () => void;
  onBlock: () => void;
}

/** One inbox line: checkbox, unread dot, sender, time, subject, categories and hover actions. */
export function GmailMessageRow({
  msg,
  categories,
  categoryIds,
  isSelected,
  actions,
}: {
  msg: EmailMessage;
  categories: Array<GmailCategory>;
  categoryIds: Array<string>;
  isSelected: boolean;
  actions: MessageRowActions;
}) {
  const emphasis = msg.isUnread ? "text-foreground" : "text-foreground/80";

  return (
    <div
      dir="rtl"
      className={cn(
        "flex items-center h-10 px-3 hover:bg-muted/50 cursor-pointer transition-colors group border-b border-border last:border-b-0",
        msg.isUnread && "bg-primary/5",
        isSelected && "bg-primary/10",
      )}
      onClick={actions.onOpen}
    >
      <div
        className="w-8 flex-shrink-0 flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <Checkbox checked={isSelected} onCheckedChange={actions.onToggle} />
      </div>

      <div className="w-5 flex-shrink-0 flex items-center justify-center">
        {msg.isUnread && <div className="w-2 h-2 rounded-full bg-primary" />}
      </div>

      <div
        className={cn(
          "w-[180px] flex-shrink-0 text-sm truncate text-right pe-3",
          msg.isUnread ? "font-bold text-foreground" : "text-foreground/80",
        )}
      >
        {extractName(msg.from)}
      </div>

      {/* Placed before the subject so the date is always visible */}
      <div className="w-[110px] flex-shrink-0 text-xs text-muted-foreground text-right pe-2">
        {formatTime(msg.date)}
      </div>

      <div className="flex-1 min-w-0 flex items-center gap-2 text-sm truncate overflow-hidden">
        <span
          className={cn("truncate", msg.isUnread && "font-semibold", emphasis)}
        >
          {msg.subject || "(ללא נושא)"}
        </span>
        <span className="text-muted-foreground truncate hidden sm:inline">
          — {msg.snippet}
        </span>
        {categoryIds.map((cId) => {
          const cat = categories.find((c) => c.id === cId);
          return cat ? (
            <span
              key={cId}
              className="text-[10px] px-1.5 py-0.5 rounded-full text-white flex-shrink-0"
              style={{ backgroundColor: cat.color }}
            >
              {cat.name}
            </span>
          ) : null;
        })}
      </div>

      <div
        className="flex gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={(e) => e.stopPropagation()}
      >
        <CategoryMenu
          categories={categories}
          onPick={actions.onAssignCategory}
          trigger={
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <Tag className="h-3 w-3" />
            </Button>
          }
        />
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={actions.onTrash}
        >
          <Trash2 className="h-3 w-3" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={actions.onBlock}
        >
          <Ban className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}
