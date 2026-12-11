import {
  applyClientContext,
  attachRecordingToBrief,
  recordingExcerpt,
  updateCopyItem,
  uploadBriefFiles,
} from "./projectSettingsActions";
import type { ClientRow, CopyItem, RecordingRow } from "./types";
import { asText, normalizeContentType } from "./copyText";
import { errorMessage } from "./copyErrors";
import { toast } from "sonner";
import { useEffect, useRef, useState } from "react";
import { useRecordings } from "./useRecordings";

export interface ProjectSettingsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: CopyItem;
  tenantId: string;
  clients: Array<ClientRow>;
  onClientChange: (id: string | null) => void;
  onSaved: () => Promise<void>;
}

/** State and actions of the copy project settings sheet. */
export function useProjectSettings(props: ProjectSettingsProps) {
  const { open, item, tenantId, clients, onSaved } = props;
  const [title, setTitle] = useState(item.title ?? "");
  const [contentType, setContentType] = useState(
    asText(item.payload?.content_type) || "posts",
  );
  const [brief, setBrief] = useState(asText(item.payload?.brief_text));
  const [assignedClientId, setAssignedClientId] = useState<string | null>(
    item.client_id,
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [recordingsOpen, setRecordingsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setTitle(item.title ?? "");
    setContentType(normalizeContentType(asText(item.payload?.content_type)));
    setBrief(asText(item.payload?.brief_text));
    setAssignedClientId(item.client_id);
  }, [item, open]);

  const recordings = useRecordings(tenantId, assignedClientId, recordingsOpen);

  /** Assigns the client with the brief and type currently in the form. */
  function applyClient(nextClientId: string | null): Promise<void> {
    return applyClientContext({
      item,
      tenantId,
      clients,
      nextClientId,
      extra: { brief_text: brief, content_type: contentType },
      onClientChange: props.onClientChange,
    });
  }

  /** Assigns the picked client right away and reloads the project. */
  async function changeClient(id: string | null) {
    setAssignedClientId(id);
    try {
      await applyClient(id);
      await onSaved();
      toast.success(id ? "נמשך האתר והקבצים של הלקוח" : "השיוך הוסר");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "השיוך נכשל"));
    }
  }

  /** Saves the name, client, type and brief, then closes the sheet. */
  async function save() {
    setSaving(true);
    try {
      await applyClient(assignedClientId);
      await updateCopyItem(item, tenantId, {
        title: title.trim() || item.title,
      });
      toast.success("ההגדרות נשמרו");
      await onSaved();
      props.onOpenChange(false);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "שמירת ההגדרות נכשלה"));
    } finally {
      setSaving(false);
    }
  }

  /** Uploads the picked files as brief files. */
  async function uploadFiles(files: FileList | null) {
    if (!files?.length) {
      return;
    }
    setUploading(true);
    try {
      await uploadBriefFiles(item, tenantId, files);
      toast.success("הקובץ צורף לבריף");
      await onSaved();
    } catch (error: unknown) {
      toast.error(errorMessage(error, "ההעלאה נכשלה"));
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  /** Pulls the recording's summary into the brief. */
  async function attachRecording(recording: RecordingRow) {
    if (!recordingExcerpt(recording)) {
      toast.error("אין תמלול או סיכום להקלטה הזו");
      return;
    }
    let nextBrief: string;
    try {
      nextBrief = await attachRecordingToBrief(
        item,
        tenantId,
        recording,
        brief,
      );
    } catch (error: unknown) {
      toast.error(errorMessage(error, "לא הצלחתי לשייך את ההקלטה"));
      return;
    }
    setBrief(nextBrief);
    toast.success("הסיכום נמשך לבריף");
    setRecordingsOpen(false);
    await onSaved();
  }

  return {
    title,
    setTitle,
    contentType,
    setContentType,
    brief,
    setBrief,
    assignedClientId,
    assignedClient:
      clients.find((client) => client.id === assignedClientId) ?? null,
    saving,
    uploading,
    recordingsOpen,
    setRecordingsOpen,
    fileInputRef,
    recordings,
    changeClient,
    save,
    uploadFiles,
    attachRecording,
  };
}

export type ProjectSettingsState = ReturnType<typeof useProjectSettings>;
