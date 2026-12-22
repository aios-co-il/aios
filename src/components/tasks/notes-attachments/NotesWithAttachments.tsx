import { useRef, type ReactNode } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import type { TaskAttachment } from "./attachmentFiles";
import { useAttachmentUpload } from "./useAttachmentUpload";
import { useAttachmentLinks } from "./useAttachmentLinks";
import { useDropTarget } from "./useDropTarget";
import { AttachmentThumbs } from "./AttachmentThumbs";
import { NotesCube } from "./NotesCube";
import { FilesCube } from "./FilesCube";
import { StackedNotes } from "./StackedNotes";

export type { TaskAttachment } from "./attachmentFiles";

interface Props {
  value: string;
  onChange: (v: string) => void;
  attachments: Array<TaskAttachment>;
  onAttachmentsChange: (a: Array<TaskAttachment>) => void;
  taskId?: string;
  placeholder?: string;
  rows?: number;
  /** stacked = notes with attach bar; notes = notes cube only; files = files cube only; cubes = notes + files side by side */
  variant?: "stacked" | "cubes" | "notes" | "files";
  notesTitle?: string;
  notesFooter?: ReactNode;
  thumbSize?: "sm" | "lg";
  /** Extra classes on the notes card wrapper (variant=notes). */
  notesWrapperClassName?: string;
  /** When true, notes card grows to fill flex parent instead of a fixed min-height. */
  fillHeight?: boolean;
  /** updates-first: feed + composer on top; compact fixed notes at bottom */
  notesLayout?: "notes-first" | "updates-first";
}

/** A task's notes and attached files, as one field, two cards, or either card alone. */
export function NotesWithAttachments(props: Props) {
  const { value, onChange, attachments, onAttachmentsChange } = props;
  const { placeholder = "הוסף הערות למשימה...", rows = 5 } = props;
  const { variant = "stacked", thumbSize = "sm" } = props;
  const { tenantId } = useCurrentTenant();
  const fileRef = useRef<HTMLInputElement>(null);
  const pasteRef = useRef<HTMLTextAreaElement>(null);
  const { uploading, upload, takeClipboardFiles, handlePaste } =
    useAttachmentUpload({
      tenantId,
      taskId: props.taskId,
      attachments,
      onAttachmentsChange,
      fileRef,
      listenForPagePaste:
        variant === "files" || variant === "cubes" || variant === "stacked",
    });
  const links = useAttachmentLinks(attachments, onAttachmentsChange);
  const { dragOver, dropHandlers } = useDropTarget(upload);
  function pickFiles() {
    fileRef.current?.click();
  }

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      multiple
      className="hidden"
      onChange={(e) => upload(e.target.files)}
    />
  );
  const thumbs = (
    <AttachmentThumbs
      attachments={attachments}
      signed={links.signed}
      large={thumbSize === "lg"}
      onOpen={links.open}
      onRemove={links.remove}
    />
  );
  const notesCube = (
    <NotesCube
      value={value}
      onChange={onChange}
      onPaste={handlePaste}
      placeholder={placeholder}
      rows={rows}
      notesTitle={props.notesTitle ?? "הערות"}
      notesFooter={props.notesFooter}
      notesWrapperClassName={props.notesWrapperClassName}
      fillHeight={props.fillHeight ?? false}
      notesLayout={props.notesLayout ?? "notes-first"}
    />
  );
  const filesCube = (
    <FilesCube
      dropHandlers={dropHandlers}
      dragOver={dragOver}
      onPaste={handlePaste}
      large={thumbSize === "lg"}
      uploading={uploading}
      onPick={pickFiles}
      hasFiles={attachments.length > 0}
      thumbs={thumbs}
      pasteRef={pasteRef}
      onPasteFiles={(data) => takeClipboardFiles(data, () => {})}
      fileInput={fileInput}
    />
  );

  if (variant === "notes") {
    return notesCube;
  }
  if (variant === "files") {
    return filesCube;
  }
  if (variant === "cubes") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3" dir="rtl">
        {notesCube}
        {filesCube}
      </div>
    );
  }
  return (
    <StackedNotes
      dropHandlers={dropHandlers}
      dragOver={dragOver}
      value={value}
      onChange={onChange}
      onPaste={handlePaste}
      placeholder={placeholder}
      rows={rows}
      uploading={uploading}
      onPick={pickFiles}
      fileInput={fileInput}
      thumbs={attachments.length > 0 && thumbs}
    />
  );
}
