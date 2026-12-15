import { insertCopyAsset, persistCopyPayload } from "./copyItemWrites";
import {
  joinCopyVariations,
  replaceCopyVariationText,
  stripVariationHeader,
} from "@/components/marketing/departments/creative/copyVariations";
import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";
import { errorMessage } from "./copyErrors";
import { toast } from "sonner";
import { useCallback, useState } from "react";

/** Editing one copy variation's text in a dialog. */
export function useVariationEditor(params: {
  selected: CopyItem | null;
  tenantId: string;
  view: SelectedCopy;
  refresh: () => Promise<void>;
}) {
  const [editingCopyId, setEditingCopyId] = useState<string | null>(null);
  const [editingCopyDraft, setEditingCopyDraft] = useState("");
  const [savingCopyEdit, setSavingCopyEdit] = useState(false);

  /** Opens the editor on the variation's text without its header. */
  function open(id: string) {
    const item = params.view.copyVariations.find(
      (variation) => variation.id === id,
    );
    if (!item) {
      return;
    }
    setEditingCopyId(id);
    setEditingCopyDraft(stripVariationHeader(item.text));
  }

  /** Closes the editor and drops the draft. */
  const close = useCallback(() => {
    setEditingCopyId(null);
    setEditingCopyDraft("");
  }, []);

  /** Saves the draft into the variation and the full copy document. */
  async function save() {
    const { selected, tenantId } = params;
    if (!selected || !editingCopyId) {
      return;
    }
    setSavingCopyEdit(true);
    try {
      const nextVariations = replaceCopyVariationText(
        params.view.copyVariations,
        editingCopyId,
        editingCopyDraft,
      );
      const nextText = joinCopyVariations(nextVariations);
      await persistCopyPayload(selected, tenantId, {
        copy_variations: nextVariations,
        copy_text: nextText,
      });
      await insertCopyAsset(selected, tenantId, {
        type: "copy",
        content: nextText,
        meta: {
          source: "variation_edit",
          variation_id: editingCopyId,
          skin_slug: "copywriter",
        },
      });
      toast.success("הווריאציה נשמרה");
      close();
      await params.refresh();
    } catch (error: unknown) {
      toast.error(errorMessage(error, "לא הצלחתי לשמור את הווריאציה"));
    } finally {
      setSavingCopyEdit(false);
    }
  }

  return {
    item:
      params.view.copyVariations.find(
        (variation) => variation.id === editingCopyId,
      ) ?? null,
    draft: editingCopyDraft,
    setDraft: setEditingCopyDraft,
    saving: savingCopyEdit,
    open,
    close,
    save,
  };
}

export type VariationEditor = ReturnType<typeof useVariationEditor>;
