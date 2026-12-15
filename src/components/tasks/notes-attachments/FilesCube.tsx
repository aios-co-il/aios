import type { ReactNode } from "react";
import { Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
import { AttachButton } from "./AttachButton";
import { PasteZone } from "./PasteZone";

/** The files card: attach button, thumbnails, a paste/drop zone and the hidden picker. */
export function FilesCube(props: {
  dropHandlers: Record<string, unknown>;
  dragOver: boolean;
  onPaste: (e: React.ClipboardEvent) => void;
  large: boolean;
  uploading: boolean;
  onPick: () => void;
  hasFiles: boolean;
  thumbs: ReactNode;
  pasteRef: React.RefObject<HTMLTextAreaElement>;
  onPasteFiles: (clipboardData: DataTransfer) => void;
  fileInput: ReactNode;
}) {
  return (
    <div
      {...props.dropHandlers}
      onPaste={props.onPaste}
      className={cn(
        "rounded-xl border border-border/60 bg-card p-3 flex flex-col shadow-elevation-1 text-right",
        props.large ? "min-h-[200px]" : "min-h-[180px]",
        props.dragOver && "border-primary bg-primary/5",
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 text-sm font-medium">
          <Paperclip className="h-4 w-4 text-muted-foreground" />
          קבצים
        </div>
        <AttachButton
          label="צרף"
          uploading={props.uploading}
          onClick={props.onPick}
        />
      </div>
      {props.hasFiles ? <div className="flex-1">{props.thumbs}</div> : null}
      <PasteZone
        hasFiles={props.hasFiles}
        pasteRef={props.pasteRef}
        onPasteFiles={props.onPasteFiles}
        onPick={props.onPick}
      />
      {props.fileInput}
    </div>
  );
}
