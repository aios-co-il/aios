import {
  type CreativeVisualStyleId,
  DEFAULT_VISUAL_STYLE_ID,
} from "@/components/marketing/departments/creative/visualStyles";
import { useEffect, useMemo, useState } from "react";
import type { CreativeProjectType } from "@/components/marketing/departments/creative/types";
import { copyPullSummary } from "@/components/marketing/copyHandoff";
import { createCreativeProject } from "./createCreativeProject";
import { createHint } from "./createHint";
import { errorMessage } from "../creativeErrors";
import { toast } from "sonner";
import { useCopyProjects } from "./useCopyProjects";

export type NewProjectMode = "manual" | "from_copy";

/** Form state of the new creative project dialog and its create action. */
export function useNewCreativeProject(params: {
  open: boolean;
  tenantId: string;
  defaultClientId?: string | null;
  onCreated: (id: string, createdClientId: string | null) => void;
}) {
  const { open, tenantId, defaultClientId } = params;
  const [mode, setMode] = useState<NewProjectMode>("manual");
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [format, setFormat] = useState("1:1");
  const [projectType, setProjectType] = useState<CreativeProjectType>("static");
  const [visualStyle, setVisualStyle] = useState<CreativeVisualStyleId>(
    DEFAULT_VISUAL_STYLE_ID,
  );
  const [copyText, setCopyText] = useState("");
  const [selectedCopyId, setSelectedCopyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [assignedClientId, setAssignedClientId] = useState<string | null>(
    defaultClientId ?? null,
  );
  const copyItems = useCopyProjects(
    tenantId,
    assignedClientId,
    open && mode === "from_copy" && !!assignedClientId,
  );
  const selectedCopyItem =
    copyItems.find((item) => item.id === selectedCopyId) ?? null;
  const pullableCopyItems = useMemo(
    () => copyItems.filter((item) => copyPullSummary(item.payload).pullable),
    [copyItems],
  );

  useEffect(() => {
    if (open) {
      setAssignedClientId(defaultClientId ?? null);
      setProjectType("static");
      setFormat("1:1");
      setVisualStyle(DEFAULT_VISUAL_STYLE_ID);
      setMode("manual");
      setSelectedCopyId(null);
      setTitle("");
      setBrief("");
      setCopyText("");
    }
  }, [defaultClientId, open]);

  useEffect(() => {
    if (mode !== "from_copy" || !selectedCopyItem) {
      return;
    }
    setTitle(selectedCopyItem.title?.trim() || "קריאייטיב מקופי");
    setBrief(String(selectedCopyItem.payload?.brief_text ?? ""));
    setCopyText(String(selectedCopyItem.payload?.copy_text ?? ""));
  }, [mode, selectedCopyItem]);

  useEffect(() => {
    if (projectType === "video" && format === "1:1") {
      setFormat("9:16");
    }
  }, [projectType, format]);

  const canCreate =
    mode === "manual"
      ? !!title.trim()
      : !!assignedClientId && !!selectedCopyId && !!title.trim();

  /** Creates the project and hands its id to the parent. */
  async function create() {
    if (!canCreate) {
      return;
    }
    setSaving(true);
    try {
      const id = await createCreativeProject({
        tenantId,
        clientId: assignedClientId,
        title,
        brief,
        copyText,
        format,
        projectType,
        visualStyle,
        linkedCopy: mode === "from_copy" ? selectedCopyItem : null,
      });
      toast.success(
        mode === "from_copy"
          ? "פרויקט קריאייטיב נוצר ושויך לקופי הקיים"
          : "הפרויקט נכנס למחלקת הקריאייטיב",
      );
      params.onCreated(id, assignedClientId);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "יצירת הפרויקט נכשלה"));
    } finally {
      setSaving(false);
    }
  }

  return {
    mode,
    setMode,
    title,
    setTitle,
    brief,
    setBrief,
    format,
    setFormat,
    projectType,
    setProjectType,
    visualStyle,
    setVisualStyle,
    copyText,
    setCopyText,
    selectedCopyId,
    setSelectedCopyId,
    assignedClientId,
    setAssignedClientId,
    selectedCopyItem,
    pullableCopyItems,
    saving,
    canCreate,
    createHint: createHint(
      { mode, title, assignedClientId, selectedCopyId },
      canCreate || saving,
    ),
    create,
  };
}

export type NewCreativeProjectForm = ReturnType<typeof useNewCreativeProject>;
