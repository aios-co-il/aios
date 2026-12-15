import { assignCopy, toggleApproval, unlinkCopy } from "./copyEdits";
import type { CopyItem } from "./types";
import type { CopyPayload } from "../../copyPayload";
import type { SelectedCopy } from "./useSelectedCopy";
import { errorMessage } from "./copyErrors";
import { joinCopyVariations } from "@/components/marketing/departments/creative/copyVariations";
import { persistCopyPayload } from "./copyItemWrites";
import { toast } from "sonner";

/** Approve, delete and assign actions on the selected project's concepts and variations. */
export function useCopyEdits(params: {
  selected: CopyItem | null;
  tenantId: string;
  view: SelectedCopy;
  refresh: () => Promise<void>;
}) {
  /** Saves the patch, toasts success when given, and reloads; toasts the failure otherwise. */
  async function save(
    patch: CopyPayload,
    failure: string,
    success?: string,
  ): Promise<void> {
    if (!params.selected) {
      return;
    }
    try {
      await persistCopyPayload(params.selected, params.tenantId, patch);
      if (success) {
        toast.success(success);
      }
      await params.refresh();
    } catch (error: unknown) {
      toast.error(errorMessage(error, failure));
    }
  }

  const { view } = params;
  return {
    toggleConceptApproval: (id: string) =>
      save(
        {
          copy_concepts: toggleApproval(
            view.concepts,
            id,
            new Date().toISOString(),
          ),
        },
        "לא הצלחתי לעדכן אישור קונספט",
      ),
    toggleCopyApproval: (id: string) => {
      const nextVariations = toggleApproval(
        view.copyVariations,
        id,
        new Date().toISOString(),
      );
      return save(
        {
          copy_variations: nextVariations,
          copy_text: joinCopyVariations(nextVariations),
        },
        "לא הצלחתי לעדכן אישור קופי",
      );
    },
    deleteConcept: (id: string) =>
      save(
        {
          copy_concepts: view.concepts.filter((concept) => concept.id !== id),
        },
        "לא הצלחתי למחוק את הקונספט",
        "הקונספט נמחק",
      ),
    deleteCopyVariation: (id: string) => {
      const nextVariations = view.copyVariations.filter(
        (item) => item.id !== id,
      );
      return save(
        {
          copy_variations: nextVariations,
          copy_text: joinCopyVariations(nextVariations),
          copy_concepts: unlinkCopy(view.concepts, id),
        },
        "לא הצלחתי למחוק את הווריאציה",
        "וריאציית הקופי נמחקה",
      );
    },
    assignConceptCopy: (conceptId: string, copyId: string) =>
      save(
        {
          copy_concepts: assignCopy(
            view.concepts,
            conceptId,
            view.copyVariations.find((item) => item.id === copyId),
          ),
        },
        "לא הצלחתי לשייך קופי לקונספט",
      ),
  };
}

export type CopyEdits = ReturnType<typeof useCopyEdits>;
