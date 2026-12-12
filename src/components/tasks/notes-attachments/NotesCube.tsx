import type { ReactNode } from "react";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

/** The notes card: title, the notes field and an optional footer (updates), in either order. */
export function NotesCube(props: {
  value: string;
  onChange: (v: string) => void;
  onPaste: (e: React.ClipboardEvent) => void;
  placeholder: string;
  rows: number;
  notesTitle: string;
  notesFooter?: ReactNode;
  notesWrapperClassName?: string;
  fillHeight: boolean;
  notesLayout: "notes-first" | "updates-first";
}) {
  const { notesFooter, fillHeight } = props;
  const updatesFirst = props.notesLayout === "updates-first";
  const notesField = (
    <Textarea
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      onPaste={props.onPaste}
      placeholder={props.placeholder}
      rows={updatesFirst ? 2 : props.rows}
      className={cn(
        "border-0 bg-transparent focus-visible:ring-0 resize-none p-0",
        updatesFirst ? "min-h-[52px] max-h-24 text-xs" : "flex-1 min-h-[72px]",
      )}
    />
  );
  return (
    <div
      className={cn(
        "rounded-xl border border-border/60 bg-card p-3 flex flex-col shadow-elevation-1 text-right",
        fillHeight ? "flex-1 h-full min-h-[200px]" : "min-h-[180px] h-full",
        props.notesWrapperClassName,
      )}
    >
      <div className="flex items-center gap-1.5 text-sm font-medium mb-2 shrink-0">
        <MessageSquare className="h-4 w-4 text-muted-foreground" />
        {props.notesTitle}
      </div>
      {updatesFirst ? (
        <>
          {notesFooter ? (
            <div className="flex flex-col flex-1 min-h-0 space-y-2 pb-3">
              {notesFooter}
            </div>
          ) : null}
          <div className="shrink-0 pt-3 border-t space-y-1">
            <p className="text-[11px] text-muted-foreground">הערות קבועות</p>
            {notesField}
          </div>
        </>
      ) : (
        <>
          {notesField}
          {notesFooter ? (
            <div
              className={cn(
                "mt-3 pt-3 border-t space-y-2",
                fillHeight && "flex flex-col flex-1 min-h-0",
              )}
            >
              {notesFooter}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
