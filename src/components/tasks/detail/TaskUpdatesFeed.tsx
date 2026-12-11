import { format } from "date-fns";
import { he } from "date-fns/locale";
import {
  ArrowRightLeft,
  Bot,
  GitCommit,
  MessageCircle,
  Send,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { resolveUpdateAuthorName } from "@/lib/updateAuthor";
import { cn } from "@/lib/utils";

import { parseOptionalDate } from "./taskDetailModel";
import type { TaskDetailState } from "./useTaskDetail";

const UPDATE_TYPE_LABELS: Record<string, string> = {
  agent_action: "פעולת סוכן",
  status_change: "שינוי סטטוס",
  assignment: "שיוך",
};

/** The update composer (Ctrl/Cmd+Enter sends) above the task's updates. */
export function TaskUpdatesFeed({ detail }: { detail: TaskDetailState }) {
  const { newUpdate, setNewUpdate, addUpdate, updates } = detail;
  return (
    <>
      <div className="flex gap-2 shrink-0">
        <Textarea
          value={newUpdate}
          onChange={(e) => setNewUpdate(e.target.value)}
          placeholder="הוסף עדכון..."
          rows={2}
          className="flex-1 bg-transparent border-input min-h-[52px]"
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              (e.metaKey || e.ctrlKey) &&
              newUpdate.trim()
            ) {
              e.preventDefault();
              addUpdate.mutate();
            }
          }}
        />
        <Button
          onClick={() => addUpdate.mutate()}
          disabled={!newUpdate.trim() || addUpdate.isPending}
          size="icon"
          className="self-end h-8 w-8"
          aria-label="שלח עדכון"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex-1 min-h-[120px] overflow-y-auto space-y-2 [scrollbar-width:thin]">
        {updates?.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-1">
            אין עדכונים עדיין
          </p>
        )}
        {updates?.map((update) => {
          const updateType =
            (update as { update_type?: string }).update_type || "comment";
          const createdAt = parseOptionalDate(update.created_at);
          return (
            <div
              key={update.id}
              className={cn(
                "p-2 rounded-lg border bg-card text-right",
                updateType === "agent_action" &&
                  "bg-brand-accent/10 border-brand-accent/30",
              )}
            >
              <div className="flex items-center justify-between mb-0.5 gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <UpdateTypeIcon updateType={updateType} />
                  <span className="text-xs font-medium truncate">
                    {resolveUpdateAuthorName(
                      detail.memberNames,
                      update.user_id,
                      update.profiles?.full_name,
                    )}
                  </span>
                  <Badge variant="outline" className="text-[10px] h-4 px-1.5">
                    {UPDATE_TYPE_LABELS[updateType] ?? "תגובה"}
                  </Badge>
                </div>
                <span className="text-[10px] text-muted-foreground shrink-0">
                  {createdAt
                    ? format(createdAt, "dd/MM HH:mm", { locale: he })
                    : ""}
                </span>
              </div>
              <p className="text-xs whitespace-pre-wrap">{update.content}</p>
            </div>
          );
        })}
      </div>
    </>
  );
}

/** The icon of an update's type. */
function UpdateTypeIcon({ updateType }: { updateType: string }) {
  if (updateType === "agent_action") {
    return (
      <Bot className="h-3.5 w-3.5 text-brand-accent-600 dark:text-brand-accent-400" />
    );
  }
  if (updateType === "status_change") {
    return <GitCommit className="h-3.5 w-3.5 text-muted-foreground" />;
  }
  if (updateType === "assignment") {
    return <ArrowRightLeft className="h-3.5 w-3.5 text-muted-foreground" />;
  }
  return <MessageCircle className="h-3.5 w-3.5 text-muted-foreground" />;
}
