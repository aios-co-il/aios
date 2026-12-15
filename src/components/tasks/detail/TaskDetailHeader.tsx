import { useCallback, useEffect, useRef } from "react";
import { UserRound } from "lucide-react";

import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import type { TaskDetailState } from "./useTaskDetail";

/** The task title, growing with its text, and who gave the task. */
export function TaskDetailHeader({
  detail,
  isActive,
}: {
  detail: TaskDetailState;
  isActive: boolean;
}) {
  const { isMobile, isPanel, form } = detail;
  const { title, creatorName } = form;
  const titleFieldRef = useTitleAutosize(title, isActive, isMobile);

  return (
    <div
      className={cn(
        "shrink-0 border-b bg-card",
        isMobile && !isPanel ? "px-3 pt-11 pb-1" : "px-4 pt-3",
      )}
    >
      {!isPanel && (
        <DialogHeader className="mb-2">
          <DialogTitle className="sr-only">פרטי משימה</DialogTitle>
        </DialogHeader>
      )}
      <div
        className={cn(
          "flex gap-2 pb-3 min-w-0",
          isMobile ? "flex-col items-stretch" : "items-center",
          !isPanel && !isMobile && "pl-10",
        )}
      >
        <Textarea
          ref={titleFieldRef}
          value={title}
          onChange={(e) => form.setTitle(e.target.value)}
          placeholder="כותרת המשימה"
          rows={isMobile ? 2 : 1}
          dir="rtl"
          className={cn(
            "min-w-0 w-full resize-none overflow-hidden border-0 bg-transparent px-0 font-bold shadow-none focus-visible:ring-0",
            "whitespace-pre-wrap break-words leading-snug text-right",
            isMobile
              ? "text-[15px] min-h-[3rem] max-h-40 py-1.5"
              : "text-base min-h-10 max-h-28 py-2",
          )}
        />
        {creatorName && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground",
              isMobile ? "self-start max-w-full" : "shrink-0 max-w-[14rem]",
            )}
            title={`המשימה ניתנה על ידי ${creatorName}`}
          >
            <UserRound className="h-3 w-3 shrink-0" />
            <span className={cn(isMobile ? "break-words" : "truncate")}>
              ניתנה על ידי {creatorName}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

/** Grows the title field to fit its text while the task is open. */
function useTitleAutosize(title: string, isActive: boolean, isMobile: boolean) {
  const titleFieldRef = useRef<HTMLTextAreaElement>(null);

  const syncTitleFieldHeight = useCallback(() => {
    const field = titleFieldRef.current;
    if (!field) {
      return;
    }
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }, []);

  useEffect(() => {
    if (!isActive) {
      return;
    }
    syncTitleFieldHeight();
  }, [title, isActive, isMobile, syncTitleFieldHeight]);

  return titleFieldRef;
}
