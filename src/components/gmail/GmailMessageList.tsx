import { Loader2, Mail } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GmailMessageRow, type MessageRowActions } from "./GmailMessageRow";
import type {
  EmailMessage,
  GmailCategory,
  MessageCategoryMap,
} from "./gmailTypes";

/** The listed messages with a select-all header, or a loading or empty state. */
export function GmailMessageList({
  isLoading,
  messages,
  categories,
  categoryMap,
  selectedIds,
  onToggleAll,
  rowActions,
}: {
  isLoading: boolean;
  messages: Array<EmailMessage>;
  categories: Array<GmailCategory>;
  categoryMap: MessageCategoryMap;
  selectedIds: Set<string>;
  onToggleAll: () => void;
  rowActions: (msg: EmailMessage) => MessageRowActions;
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="animate-spin h-8 w-8 text-muted-foreground" />
      </div>
    );
  }
  if (messages.length === 0) {
    return (
      <div className="text-center p-12 text-muted-foreground">
        <Mail className="h-12 w-12 mx-auto mb-2 opacity-50" />
        <p>אין הודעות לתאריך זה</p>
      </div>
    );
  }
  return (
    <ScrollArea className="max-h-[calc(100vh-260px)]" dir="rtl">
      <div
        dir="rtl"
        className="flex items-center h-9 px-3 border-b bg-muted/30 text-xs text-muted-foreground"
      >
        <div
          className="w-8 flex-shrink-0 flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox
            checked={
              messages.length > 0 && selectedIds.size === messages.length
            }
            onCheckedChange={onToggleAll}
          />
        </div>
        <div className="w-5 flex-shrink-0" />
        <div className="w-[180px] flex-shrink-0 text-right pe-3">שולח</div>
        <div className="w-[110px] flex-shrink-0 text-right pe-2">תאריך</div>
        <div className="flex-1 min-w-0 text-right">נושא</div>
      </div>
      <div className="divide-y divide-border">
        {messages.map((msg) => (
          <GmailMessageRow
            key={msg.id}
            msg={msg}
            categories={categories}
            categoryIds={categoryMap[msg.id] || []}
            isSelected={selectedIds.has(msg.id)}
            actions={rowActions(msg)}
          />
        ))}
      </div>
    </ScrollArea>
  );
}
