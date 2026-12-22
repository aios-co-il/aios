import type { ReactNode } from "react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { AttachButton } from "./AttachButton";

/** The default layout: notes with an attach bar under them, thumbnails below. */
export function StackedNotes(props: {
  dropHandlers: Record<string, unknown>;
  dragOver: boolean;
  value: string;
  onChange: (v: string) => void;
  onPaste: (e: React.ClipboardEvent) => void;
  placeholder: string;
  rows: number;
  uploading: boolean;
  onPick: () => void;
  fileInput: ReactNode;
  thumbs: ReactNode | null;
}) {
  return (
    <div className="space-y-2">
      <div
        {...props.dropHandlers}
        className={cn(
          "relative rounded-md border",
          props.dragOver ? "border-primary bg-primary/5" : "border-input",
        )}
      >
        <Textarea
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          onPaste={props.onPaste}
          placeholder={props.placeholder}
          rows={props.rows}
          className="border-0 focus-visible:ring-0 resize-none"
        />
        <div className="flex items-center justify-between px-2 py-1 border-t bg-muted/30">
          <span className="text-xs text-muted-foreground">
            הדבק (Ctrl+V), גרור או לחץ לצירוף
          </span>
          <AttachButton
            label="צרף קובץ"
            uploading={props.uploading}
            onClick={props.onPick}
          />
          {props.fileInput}
        </div>
      </div>
      {props.thumbs}
    </div>
  );
}
