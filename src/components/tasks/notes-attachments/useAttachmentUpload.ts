/** Uploading task files: from the picker, a drop, or a paste in the field or on the page. */
import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  claimClipboardPaste,
  filesFromClipboardData,
  shouldUploadClipboardPaste,
} from "@/lib/clipboardFiles";
import {
  MAX_ATTACHMENT_BYTES,
  sanitize,
  type TaskAttachment,
} from "./attachmentFiles";

type UploadOptions = {
  tenantId: string | null | undefined;
  taskId: string | undefined;
  attachments: Array<TaskAttachment>;
  onAttachmentsChange: (a: Array<TaskAttachment>) => void;
  fileRef: React.RefObject<HTMLInputElement>;
  /** Whether a paste anywhere on the page may attach files. */
  listenForPagePaste: boolean;
};

/** The upload handler, the paste handlers and whether an upload is running. */
export function useAttachmentUpload(options: UploadOptions) {
  const { tenantId, taskId, attachments, onAttachmentsChange, fileRef } =
    options;
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (files: FileList | Array<File> | null) => {
      if (!files || !tenantId) {
        return;
      }
      const arr = Array.from(files);
      if (!arr.length) {
        return;
      }
      // Storage policy: files live at {tenant}/{task}/ and only viewers of
      // that task read them, so a file needs a saved task first.
      if (!taskId) {
        toast.error("שמרו את המשימה לפני צירוף קבצים");
        return;
      }
      setUploading(true);
      const added: Array<TaskAttachment> = [];
      try {
        for (const file of arr) {
          if (file.size > MAX_ATTACHMENT_BYTES) {
            toast.error(`${file.name} גדול מדי (עד 10MB)`);
            continue;
          }
          const safe = sanitize(file.name);
          const path = `${tenantId}/${taskId}/${Date.now()}_${safe}`;
          const { error } = await supabase.storage
            .from("task-attachments")
            .upload(path, file, { contentType: file.type });
          if (error) {
            console.error(error);
            toast.error(`שגיאה בהעלאת ${file.name}`);
            continue;
          }
          added.push({
            name: file.name,
            path,
            type: file.type,
            size: file.size,
            uploaded_at: new Date().toISOString(),
          });
        }
        if (added.length) {
          onAttachmentsChange([...attachments, ...added]);
          toast.success(`${added.length} קבצים צורפו`);
        }
      } finally {
        setUploading(false);
        if (fileRef.current) {
          fileRef.current.value = "";
        }
      }
    },
    [attachments, onAttachmentsChange, taskId, tenantId],
  );

  const takeClipboardFiles = useCallback(
    (
      clipboardData: DataTransfer | null | undefined,
      preventDefault: () => void,
    ) => {
      const files = filesFromClipboardData(clipboardData ?? null);
      if (!files.length) {
        return false;
      }
      if (!claimClipboardPaste()) {
        return true;
      }
      preventDefault();
      void upload(files);
      return true;
    },
    [upload],
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      takeClipboardFiles(e.clipboardData, () => e.preventDefault());
    },
    [takeClipboardFiles],
  );

  const { listenForPagePaste } = options;
  useEffect(() => {
    if (!listenForPagePaste) {
      return;
    }
    function onPaste(event: ClipboardEvent) {
      const files = filesFromClipboardData(event.clipboardData);
      if (!shouldUploadClipboardPaste(event.target, files)) {
        return;
      }
      takeClipboardFiles(event.clipboardData, () => event.preventDefault());
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [listenForPagePaste, takeClipboardFiles]);

  return { uploading, upload, takeClipboardFiles, handlePaste };
}
