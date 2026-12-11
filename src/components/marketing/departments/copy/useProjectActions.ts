import type { CopyItem } from "./types";
import { errorMessage } from "./copyErrors";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";

/** Renaming and deleting copy projects from the sidebar. */
export function useProjectActions(params: {
  items: Array<CopyItem>;
  tenantId: string;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  refresh: () => Promise<void>;
}) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CopyItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  /** Opens the inline rename field on the project. */
  function startRename(item: CopyItem) {
    setRenamingId(item.id);
    setRenameValue(item.title ?? "");
  }

  /** Saves a changed, non-empty name and closes the field. */
  async function saveRename(itemId: string) {
    const nextTitle = renameValue.trim();
    setRenamingId(null);
    if (!nextTitle) {
      return;
    }
    const current = params.items.find((item) => item.id === itemId);
    if (current && current.title === nextTitle) {
      return;
    }
    try {
      const { error } = await supabase
        .from("marketing_work_items")
        .update({ title: nextTitle })
        .eq("id", itemId)
        .eq("tenant_id", params.tenantId);
      if (error) {
        throw error;
      }
      toast.success("השם עודכן");
      await params.refresh();
    } catch (error: unknown) {
      toast.error(errorMessage(error, "לא הצלחתי לעדכן את השם"));
    }
  }

  /** Deletes the project waiting for confirmation. */
  async function deleteProject() {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    try {
      await deleteCopyProject(deleteTarget.id, params.tenantId);
      if (params.selectedId === deleteTarget.id) {
        params.setSelectedId(null);
      }
      toast.success("הפרויקט נמחק");
      setDeleteTarget(null);
      await params.refresh();
    } catch (error: unknown) {
      toast.error(errorMessage(error, "המחיקה נכשלה"));
    } finally {
      setDeleting(false);
    }
  }

  return {
    renamingId,
    setRenamingId,
    renameValue,
    setRenameValue,
    startRename,
    saveRename,
    deleteTarget,
    setDeleteTarget,
    deleting,
    deleteProject,
  };
}

export type ProjectActions = ReturnType<typeof useProjectActions>;

/** Deletes the project's assets and the project itself. */
async function deleteCopyProject(itemId: string, tenantId: string) {
  await supabase
    .from("marketing_assets")
    .delete()
    .eq("item_id", itemId)
    .eq("tenant_id", tenantId);
  const { error } = await supabase
    .from("marketing_work_items")
    .delete()
    .eq("id", itemId)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
}
